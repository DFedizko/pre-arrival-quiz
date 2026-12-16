import { APICallError } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSdkQuizGenerator } from "../../../../src/adapters/llm/ai-sdk-quiz-generator.ts";
import { QuizGenerationFailedError } from "../../../../src/application/errors/quiz-generation-failed-error.ts";
import { HouseRules } from "../../../../src/domain/house-rules.ts";
import { PINE_COURT_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";
import { answeringModel, failingModel, hangingModel } from "./__stubs__/quiz-models.stub.ts";

const HOUSE_RULES = new HouseRules({
    content: "# Pine Court\n\nQuiet hours are 9:00 PM to 7:00 AM.",
    sourceUrl: "http://localhost/house-rules-pine-court.md",
});
const VALID_QUIZ = { questions: PINE_COURT_QUESTIONS };
const SCHEMA_INVALID_QUIZ = { questions: PINE_COURT_QUESTIONS.slice(0, 2) };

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
    await vi.advanceTimersByTimeAsync(AiSdkQuizGenerator.TIMEOUT_MS);
    return generation;
};

describe("AiSdkQuizGenerator", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it("returns the first model's schema-valid quiz", async () => {
        const generator = new AiSdkQuizGenerator([answeringModel("first", VALID_QUIZ)]);

        const generation = await generator.generate(HOUSE_RULES);

        expect(generation).toEqual({ modelName: "first", quiz: VALID_QUIZ });
    });

    it("moves to the next model when the first times out", async () => {
        useFakeClock();
        const generator = new AiSdkQuizGenerator([hangingModel("slow"), answeringModel("second", VALID_QUIZ)]);

        const generation = await passTimeout(generator.generate(HOUSE_RULES));

        expect(generation.modelName).toBe("second");
    });

    it("moves to the next model when output breaks the schema", async () => {
        const models = [answeringModel("sloppy", SCHEMA_INVALID_QUIZ), answeringModel("second", VALID_QUIZ)];
        const generator = new AiSdkQuizGenerator(models);

        const generation = await generator.generate(HOUSE_RULES);

        expect(generation).toEqual({ modelName: "second", quiz: VALID_QUIZ });
    });

    it("does not call later models once one succeeds", async () => {
        const later = answeringModel("later", VALID_QUIZ);
        const generator = new AiSdkQuizGenerator([answeringModel("first", VALID_QUIZ), later]);

        await generator.generate(HOUSE_RULES);

        expect(later.model.doGenerateCalls).toHaveLength(0);
    });

    it("fails with one reason per model when every model fails", async () => {
        useFakeClock();
        const models = [
            hangingModel("slow"),
            failingModel("down", providerError()),
            answeringModel("sloppy", SCHEMA_INVALID_QUIZ),
        ];
        const generation = new AiSdkQuizGenerator(models).generate(HOUSE_RULES);

        const error = await passTimeout(captureFailure(generation));

        expect(error).toBeInstanceOf(QuizGenerationFailedError);
        expect((error as QuizGenerationFailedError).failures).toEqual([
            "slow: The operation was aborted due to timeout",
            "down: Rate limit reached",
            expect.stringMatching(/^sloppy: No object generated/),
        ]);
    });

    it("names every failed model in the error message", async () => {
        const models = [failingModel("down", providerError()), answeringModel("sloppy", SCHEMA_INVALID_QUIZ)];

        const error = await captureFailure(new AiSdkQuizGenerator(models).generate(HOUSE_RULES));

        expect((error as Error).message).toMatch(/down: Rate limit reached; sloppy: /);
    });

    it("passes an abort signal and the output-token limit", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new AiSdkQuizGenerator([model]).generate(HOUSE_RULES);

        const [call] = model.model.doGenerateCalls;
        expect(call?.abortSignal).toBeInstanceOf(AbortSignal);
        expect(call?.maxOutputTokens).toBe(AiSdkQuizGenerator.MAX_OUTPUT_TOKENS);
    });

    it("forwards a model's provider options", async () => {
        const model = { ...answeringModel("first", VALID_QUIZ), providerOptions: { groq: { reasoningEffort: "low" } } };

        await new AiSdkQuizGenerator([model]).generate(HOUSE_RULES);

        expect(model.model.doGenerateCalls[0]?.providerOptions).toEqual({ groq: { reasoningEffort: "low" } });
    });

    it("sends the house rules inside house_rules tags", async () => {
        const model = answeringModel("first", VALID_QUIZ);

        await new AiSdkQuizGenerator([model]).generate(HOUSE_RULES);

        expect(JSON.stringify(model.model.doGenerateCalls[0]?.prompt)).toContain(
            JSON.stringify(`<house_rules>\n${HOUSE_RULES.content}\n</house_rules>`).slice(1, -1),
        );
    });
});
