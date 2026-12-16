import { APICallError } from "ai";
import { describe, expect, it } from "vitest";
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
const TEST_TIMEOUT_MS = 20;

const providerError = () =>
    new APICallError({
        message: "Rate limit reached",
        url: "http://localhost",
        requestBodyValues: {},
        statusCode: 429,
    });

const captureFailure = async (generator: AiSdkQuizGenerator) => {
    try {
        await generator.generate(HOUSE_RULES);
    } catch (error) {
        return error;
    }
    throw new Error("Expected the generation to fail");
};

describe("AiSdkQuizGenerator", () => {
    it("returns the first model's schema-valid quiz", async () => {
        const generator = new AiSdkQuizGenerator([answeringModel("first", VALID_QUIZ)]);

        const generation = await generator.generate(HOUSE_RULES);

        expect(generation).toEqual({ modelName: "first", quiz: VALID_QUIZ });
    });

    it("moves to the next model when the first times out", async () => {
        const models = [hangingModel("slow"), answeringModel("second", VALID_QUIZ)];
        const generator = new AiSdkQuizGenerator(models, TEST_TIMEOUT_MS);

        const generation = await generator.generate(HOUSE_RULES);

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
        const models = [
            hangingModel("slow"),
            failingModel("down", providerError()),
            answeringModel("sloppy", SCHEMA_INVALID_QUIZ),
        ];
        const generator = new AiSdkQuizGenerator(models, TEST_TIMEOUT_MS);

        const error = await captureFailure(generator);

        expect(error).toBeInstanceOf(QuizGenerationFailedError);
        expect((error as QuizGenerationFailedError).failures).toEqual([
            { modelName: "slow", kind: "timeout", detail: expect.any(String) },
            { modelName: "down", kind: "provider error", detail: "Rate limit reached" },
            { modelName: "sloppy", kind: "schema-invalid", detail: expect.any(String) },
        ]);
    });

    it("names every failed model in the error message", async () => {
        const models = [failingModel("down", providerError()), answeringModel("sloppy", SCHEMA_INVALID_QUIZ)];
        const generator = new AiSdkQuizGenerator(models);

        const error = await captureFailure(generator);

        expect((error as Error).message).toMatch(/down: provider error.*sloppy: schema-invalid/s);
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
