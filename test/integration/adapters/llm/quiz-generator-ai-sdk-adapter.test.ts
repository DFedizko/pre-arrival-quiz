import { APICallError } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuizGeneratorAiSdkAdapter } from "../../../../src/adapters/llm/quiz-generator-ai-sdk-adapter.ts";
import { QuizGenerationFailedError } from "../../../../src/application/errors/quiz-generation-failed-error.ts";
import { HouseRules } from "../../../../src/domain/house-rules.ts";
import { DEPOSIT_FOCUS, QUIET_HOURS_FOCUS } from "../../../__fixtures__/focus-rules.fixture.ts";
import { PINE_COURT_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";
import { SpanRecorder, tracedMetadata } from "../__fixtures__/span-recorder.fixture.ts";
import { answeringModel, failingModel, hangingModel } from "./__stubs__/quiz-models.stub.ts";

const HOUSE_RULES = new HouseRules({
    content: "# Pine Court\n\nQuiet hours are 9:00 PM to 7:00 AM.",
    sourceUrl: "http://localhost/house-rules-pine-court.md",
});
const VALID_QUIZ = { questions: PINE_COURT_QUESTIONS };
const SCHEMA_INVALID_QUIZ = { questions: PINE_COURT_QUESTIONS.slice(0, 2) };

const recorder = new SpanRecorder();

const providerError = () =>
    new APICallError({
        message: "Rate limit reached",
        url: "http://localhost",
        requestBodyValues: {},
        statusCode: 429,
    });

const captureFailure = async (generation: Promise<unknown>) => {
    try {
        await generation;
    } catch (error) {
        return error;
    }
    throw new Error("Expected the generation to fail");
};

const abortAfter = (ms: number) => {
    const controller = new AbortController();
    setTimeout(
        () => controller.abort(new DOMException("The operation was aborted due to timeout", "TimeoutError")),
        ms,
    );
    return controller.signal;
};

const useFakeClock = () => {
    vi.useFakeTimers();
    vi.spyOn(AbortSignal, "timeout").mockImplementation(abortAfter);
};

const passTimeout = async <T>(generation: Promise<T>) => {
    await vi.advanceTimersByTimeAsync(QuizGeneratorAiSdkAdapter.TIMEOUT_MS);
    return generation;
};

describe("QuizGeneratorAiSdkAdapter", () => {
    afterEach(async () => {
        vi.restoreAllMocks();
        vi.useRealTimers();
        await recorder.stop();
    });

    it("returns the first model's schema-valid quiz", async () => {
        const generator = new QuizGeneratorAiSdkAdapter([answeringModel("first", VALID_QUIZ)]);

        const generation = await generator.generate(HOUSE_RULES);

        expect(generation).toEqual({ modelName: "mock-provider/first", quiz: VALID_QUIZ });
    });

    it("moves to the next model when the first times out", async () => {
        useFakeClock();
        const generator = new QuizGeneratorAiSdkAdapter([hangingModel("slow"), answeringModel("second", VALID_QUIZ)]);

        const generation = await passTimeout(generator.generate(HOUSE_RULES));

        expect(generation.modelName).toBe("mock-provider/second");
    });

    it("moves to the next model when output breaks the schema", async () => {
        const models = [answeringModel("sloppy", SCHEMA_INVALID_QUIZ), answeringModel("second", VALID_QUIZ)];
        const generator = new QuizGeneratorAiSdkAdapter(models);

        const generation = await generator.generate(HOUSE_RULES);

        expect(generation).toEqual({ modelName: "mock-provider/second", quiz: VALID_QUIZ });
    });

    it("does not call later models once one succeeds", async () => {
        const later = answeringModel("later", VALID_QUIZ);
        const generator = new QuizGeneratorAiSdkAdapter([answeringModel("first", VALID_QUIZ), later]);

        await generator.generate(HOUSE_RULES);

        expect(later.doGenerateCalls).toHaveLength(0);
    });

    it("fails with one reason per model when every model fails", async () => {
        useFakeClock();
        const models = [
            hangingModel("slow"),
            failingModel("down", providerError()),
            answeringModel("sloppy", SCHEMA_INVALID_QUIZ),
        ];
        const generation = new QuizGeneratorAiSdkAdapter(models).generate(HOUSE_RULES);

        const error = await passTimeout(captureFailure(generation));

        expect(error).toBeInstanceOf(QuizGenerationFailedError);
        expect((error as QuizGenerationFailedError).failures).toEqual([
            "mock-provider/slow: The operation was aborted due to timeout",
            "mock-provider/down: Rate limit reached",
            expect.stringMatching(/^mock-provider\/sloppy: No object generated/),
        ]);
    });

    it("names every failed model in the error message", async () => {
        const models = [failingModel("down", providerError()), answeringModel("sloppy", SCHEMA_INVALID_QUIZ)];

        const error = await captureFailure(new QuizGeneratorAiSdkAdapter(models).generate(HOUSE_RULES));

        expect((error as Error).message).toMatch(/mock-provider\/down: Rate limit reached; mock-provider\/sloppy: /);
    });

    it("passes an abort signal and the output-token limit", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new QuizGeneratorAiSdkAdapter([model]).generate(HOUSE_RULES);

        const [call] = model.doGenerateCalls;
        expect(call?.abortSignal).toBeInstanceOf(AbortSignal);
        expect(call?.maxOutputTokens).toBe(QuizGeneratorAiSdkAdapter.MAX_OUTPUT_TOKENS);
    });

    it("tries Groq gpt-oss, Groq Qwen, then OpenRouter GLM by default", () => {
        const names = QuizGeneratorAiSdkAdapter.DEFAULT_MODELS.map((model) => QuizGeneratorAiSdkAdapter.nameOf(model));

        expect(names).toEqual([
            "groq.chat/openai/gpt-oss-120b",
            "groq.chat/qwen/qwen3.8-27b",
            "openrouter/z-ai/glm-5.3:free",
        ]);
    });

    it("sends the house rules inside house_rules tags", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new QuizGeneratorAiSdkAdapter([model]).generate(HOUSE_RULES);

        expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
            JSON.stringify(`<house_rules>\n${HOUSE_RULES.content}\n</house_rules>`).slice(1, -1),
        );
    });

    it("traces each fallback hop as generate-quiz with the house rules", async () => {
        recorder.start();
        const models = [failingModel("down", providerError()), answeringModel("second", VALID_QUIZ)];

        await new QuizGeneratorAiSdkAdapter(models).generate(HOUSE_RULES);

        expect(recorder.attributes).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ "gen_ai.agent.name": QuizGeneratorAiSdkAdapter.FUNCTION_ID }),
                ...[0, 1].map((hop) => expect.objectContaining(tracedMetadata(HOUSE_RULES, hop))),
            ]),
        );
    });

    it("sends the focus rules inside past_mistakes tags when given a focus", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new QuizGeneratorAiSdkAdapter([model]).generate(HOUSE_RULES, [QUIET_HOURS_FOCUS, DEPOSIT_FOCUS]);

        const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
        expect(prompt).toContain("<past_mistakes>");
        expect(prompt).toContain(DEPOSIT_FOCUS.text);
        expect(prompt).toContain("<house_rules>");
    });

    it("sends no past_mistakes tags without a focus", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new QuizGeneratorAiSdkAdapter([model]).generate(HOUSE_RULES);

        expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).not.toContain("past_mistakes");
    });

    it("traces a generation with a focus as generate-quiz-past-mistakes", async () => {
        recorder.start();

        await new QuizGeneratorAiSdkAdapter([answeringModel("first", VALID_QUIZ)]).generate(HOUSE_RULES, [
            QUIET_HOURS_FOCUS,
        ]);

        const agentNames = recorder.attributes.map((attributes) => attributes["gen_ai.agent.name"]);
        expect(QuizGeneratorAiSdkAdapter.PAST_MISTAKES_FUNCTION_ID).toBe("generate-quiz-past-mistakes");
        expect(agentNames).toContain(QuizGeneratorAiSdkAdapter.PAST_MISTAKES_FUNCTION_ID);
        expect(agentNames).not.toContain(QuizGeneratorAiSdkAdapter.FUNCTION_ID);
    });
});
