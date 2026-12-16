import { APICallError } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSdkQuestionJudge } from "../../../../src/adapters/llm/ai-sdk-question-judge.ts";
import { AiSdkQuizGenerator } from "../../../../src/adapters/llm/ai-sdk-quiz-generator.ts";
import { QuestionJudgingFailedError } from "../../../../src/application/errors/question-judging-failed-error.ts";
import { HouseRules } from "../../../../src/domain/house-rules.ts";
import { PINE_COURT_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";
import { answeringModel, failingModel, hangingModel } from "./__stubs__/quiz-models.stub.ts";

const HOUSE_RULES = new HouseRules({
    content: "# Pine Court\n\nQuiet hours are 9:00 PM to 7:00 AM.",
    sourceUrl: "http://localhost/house-rules-pine-court.md",
});
const GENERATOR = "mock-provider/generator";
const WRONG_ANSWER = "Option B is also allowed: the rules say dogs up to 15 kg";

const supportAll = () => ({
    verdicts: PINE_COURT_QUESTIONS.map((_, index) => ({ index, supported: true, reason: "" })),
});

const rejectAt = (rejectedIndex: number) => ({
    verdicts: supportAll().verdicts.map((verdict) =>
        verdict.index === rejectedIndex ? { ...verdict, supported: false, reason: WRONG_ANSWER } : verdict,
    ),
});

const judgeWith = (models: ReturnType<typeof answeringModel>[], generatingModel = GENERATOR) =>
    new AiSdkQuestionJudge(models).judge({
        houseRules: HOUSE_RULES,
        candidates: PINE_COURT_QUESTIONS,
        generatingModel,
    });

const TO_JUDGE = { houseRules: HOUSE_RULES, candidates: PINE_COURT_QUESTIONS, generatingModel: GENERATOR };

const recordCap = (sentCaps: object[]) => async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(init?.body as string);
    sentCaps.push({ model: body.model, maxTokens: body.max_tokens });
    return Response.json({ error: { message: "Provider down" } }, { status: 400 });
};

const stubProviders = () => {
    const sentCaps: object[] = [];
    vi.stubEnv("GROQ_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(recordCap(sentCaps)));
    return sentCaps;
};

const providerError = () =>
    new APICallError({
        message: "Rate limit reached",
        url: "http://localhost",
        requestBodyValues: {},
        statusCode: 429,
    });

const captureFailure = async (judging: Promise<unknown>) => {
    try {
        await judging;
    } catch (error) {
        return error;
    }
    throw new Error("Expected the judging to fail");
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

const ALL_INDEXES = [0, 1, 2, 3, 4, 5];
const GROQ_FREE_OUTPUT_PER_MINUTE = 1_000;
const DEFAULT_JUDGE_NAMES = AiSdkQuestionJudge.DEFAULT_MODELS.map((model) => AiSdkQuizGenerator.nameOf(model));

describe("AiSdkQuestionJudge", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("supports every question the judge approves", async () => {
        const judgement = await judgeWith([answeringModel("judge", supportAll())]);

        expect(judgement).toEqual({ modelName: "mock-provider/judge", supportedIndexes: ALL_INDEXES, rejected: [] });
    });

    it("rejects a question whose marked answer is wrong, with the judge's reason", async () => {
        const judgement = await judgeWith([answeringModel("judge", rejectAt(4))]);

        expect(judgement.supportedIndexes).toEqual([0, 1, 2, 3, 5]);
        expect(judgement.rejected).toEqual([{ index: 4, reason: WRONG_ANSWER }]);
    });

    it("rejects a question the judge gave no verdict for", async () => {
        const verdicts = supportAll().verdicts.filter((verdict) => verdict.index !== 2);

        const judgement = await judgeWith([answeringModel("judge", { verdicts })]);

        expect(judgement.supportedIndexes).toEqual([0, 1, 3, 4, 5]);
        expect(judgement.rejected).toEqual([{ index: 2, reason: AiSdkQuestionJudge.MISSING_VERDICT }]);
    });

    it("rejects a question when any of its verdicts is unsupported", async () => {
        const verdicts = [...supportAll().verdicts, { index: 3, supported: false, reason: WRONG_ANSWER }];

        const judgement = await judgeWith([answeringModel("judge", { verdicts })]);

        expect(judgement.supportedIndexes).toEqual([0, 1, 2, 4, 5]);
        expect(judgement.rejected).toEqual([{ index: 3, reason: WRONG_ANSWER }]);
    });

    it("ignores verdicts for questions that do not exist", async () => {
        const verdicts = [...supportAll().verdicts, { index: 9, supported: false, reason: WRONG_ANSWER }];

        const judgement = await judgeWith([answeringModel("judge", { verdicts })]);

        expect(judgement).toMatchObject({ supportedIndexes: ALL_INDEXES, rejected: [] });
    });

    it("judges the whole quiz in one call", async () => {
        const model = answeringModel("judge", supportAll());

        await judgeWith([model]);

        expect(model.doGenerateCalls).toHaveLength(1);
    });

    it("skips the model that generated the quiz", async () => {
        const generator = answeringModel("generator", supportAll());

        const judgement = await judgeWith([generator, answeringModel("judge", supportAll())]);

        expect(judgement.modelName).toBe("mock-provider/judge");
        expect(generator.doGenerateCalls).toHaveLength(0);
    });

    it("moves to the next model when the first fails", async () => {
        const judgement = await judgeWith([
            failingModel("down", providerError()),
            answeringModel("judge", supportAll()),
        ]);

        expect(judgement.modelName).toBe("mock-provider/judge");
    });

    it("moves to the next model when the first times out", async () => {
        useFakeClock();
        const judging = judgeWith([hangingModel("slow"), answeringModel("judge", supportAll())]);

        await vi.advanceTimersByTimeAsync(AiSdkQuestionJudge.TIMEOUT_MS);

        expect((await judging).modelName).toBe("mock-provider/judge");
    });

    it("fails with a typed error naming each model when every model fails", async () => {
        const models = [
            answeringModel("generator", supportAll()),
            failingModel("down", providerError()),
            answeringModel("sloppy", { verdicts: "all good" }),
        ];

        const error = await captureFailure(judgeWith(models));

        expect(error).toBeInstanceOf(QuestionJudgingFailedError);
        expect((error as QuestionJudgingFailedError).failures).toEqual([
            "mock-provider/generator: generated the quiz",
            "mock-provider/down: Rate limit reached",
            expect.stringMatching(/^mock-provider\/sloppy: No object generated/),
        ]);
    });

    it("fails with a typed error when the only model is the generating one", async () => {
        const error = await captureFailure(judgeWith([answeringModel("generator", supportAll())]));

        expect(error).toBeInstanceOf(QuestionJudgingFailedError);
    });

    it("tries Groq Qwen, Groq gpt-oss, then OpenRouter GLM by default", () => {
        expect(DEFAULT_JUDGE_NAMES).toEqual([
            "groq.chat/qwen/qwen3.8-27b",
            "groq.chat/openai/gpt-oss-120b",
            "openrouter/z-ai/glm-5.3:free",
        ]);
    });

    it.each(AiSdkQuizGenerator.DEFAULT_MODELS.map((model) => AiSdkQuizGenerator.nameOf(model)))(
        "keeps two default judges when %s generated the quiz",
        (generatingModel) => {
            expect(DEFAULT_JUDGE_NAMES.filter((name) => name !== generatingModel).length).toBeGreaterThanOrEqual(2);
        },
    );

    it("caps each default judge's output: Qwen under Groq's free limit, reasoning models with room", async () => {
        const sentCaps = stubProviders();

        await captureFailure(new AiSdkQuestionJudge().judge(TO_JUDGE));

        expect(sentCaps).toEqual([
            { model: "qwen/qwen3.8-27b", maxTokens: AiSdkQuestionJudge.NO_THINKING_OUTPUT_TOKENS },
            { model: "openai/gpt-oss-120b", maxTokens: AiSdkQuestionJudge.REASONING_OUTPUT_TOKENS },
            { model: "z-ai/glm-5.3:free", maxTokens: AiSdkQuestionJudge.REASONING_OUTPUT_TOKENS },
        ]);
        expect(AiSdkQuestionJudge.NO_THINKING_OUTPUT_TOKENS).toBeLessThan(GROQ_FREE_OUTPUT_PER_MINUTE);
    });

    it("sends the house rules inside house_rules tags", async () => {
        const model = answeringModel("judge", supportAll());

        await judgeWith([model]);

        expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
            JSON.stringify(`<house_rules>\n${HOUSE_RULES.content}\n</house_rules>`).slice(1, -1),
        );
    });

    it("passes an abort signal", async () => {
        const model = answeringModel("judge", supportAll());

        await judgeWith([model]);

        expect(model.doGenerateCalls[0]?.abortSignal).toBeInstanceOf(AbortSignal);
    });
});
