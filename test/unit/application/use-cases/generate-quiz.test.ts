import { describe, expect, it } from "vitest";
import { BuildingNotFoundError } from "../../../../src/application/errors/building-not-found-error.ts";
import { HouseRulesUnavailableError } from "../../../../src/application/errors/house-rules-unavailable-error.ts";
import { QuestionJudgingFailedError } from "../../../../src/application/errors/question-judging-failed-error.ts";
import { QuizGenerationFailedError } from "../../../../src/application/errors/quiz-generation-failed-error.ts";
import { QuizUnavailableError } from "../../../../src/application/errors/quiz-unavailable-error.ts";
import type { QuizGeneration } from "../../../../src/application/ports/quiz-generator.ts";
import { GenerateQuiz } from "../../../../src/application/use-cases/generate-quiz.ts";
import type { HouseRules } from "../../../../src/domain/house-rules.ts";
import type { Quiz } from "../../../../src/domain/quiz.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";
import { buildHouseRules, HOUSE_RULES } from "../../__fixtures__/house-rules.fixture.ts";
import { buildQuiz, QUIZ_MODELS } from "../../__fixtures__/quizzes.fixture.ts";
import { InMemoryQuizRepository } from "./__fakes__/in-memory-quiz-repository.fake.ts";
import { StubBuildingCatalog } from "./__stubs__/building-catalog.stub.ts";
import { StubHouseRulesSource } from "./__stubs__/house-rules-source.stub.ts";
import { StubQuestionJudge } from "../../../__stubs__/question-judge.stub.ts";
import { StubQuizGenerator } from "../../../__stubs__/quiz-generator.stub.ts";

const BUILDING = { id: "harbor-lofts", name: "Harbor Lofts", houseRulesUrl: "https://example.test/harbor.md" };

const SHUFFLED_FIRST_OPTIONS = expect.arrayContaining(
    (HARBOR_LOFTS_QUESTIONS[0]?.options ?? []).map(({ text }) => expect.objectContaining({ text })),
);

const GENERATING_MODEL = "stub/generator";

const MADE_UP = generatedQuestion({ text: "When is check-out?", sourceQuote: "Check-out is possible until 2:00 PM." });

const GENERATION: QuizGeneration = {
    modelName: GENERATING_MODEL,
    quiz: {
        questions: HARBOR_LOFTS_QUESTIONS.map((question, index) => ({ ...question, risk: index ? "low" : "high" })),
    },
};

const TOO_FEW: QuizGeneration = {
    modelName: GENERATING_MODEL,
    quiz: { questions: [...HARBOR_LOFTS_QUESTIONS.slice(0, 3), MADE_UP, MADE_UP] },
};

const UNREACHABLE = new HouseRulesUnavailableError("HTTP 500", BUILDING.houseRulesUrl);

const MODELS_DOWN = new QuizGenerationFailedError(["stub/generator: rate limited"]);

type Scenario = {
    readonly houseRules?: HouseRules | Error;
    readonly generations?: readonly (QuizGeneration | Error)[];
    readonly judge?: StubQuestionJudge;
    readonly saved?: readonly Quiz[];
};

const arrange = ({ houseRules = HOUSE_RULES, generations = [GENERATION], judge, saved = [] }: Scenario = {}) => {
    const repository = new InMemoryQuizRepository();
    repository.saved.push(...saved);
    const generator = new StubQuizGenerator(generations);
    const questionJudge = judge ?? new StubQuestionJudge();
    const source = new StubHouseRulesSource(houseRules);
    const catalog = new StubBuildingCatalog([BUILDING]);
    const useCase = new GenerateQuiz(catalog, source, generator, questionJudge, repository);
    return { useCase, repository, generator, judge: questionJudge, source };
};

const execute = (useCase: GenerateQuiz) => useCase.execute({ buildingId: BUILDING.id });

const CHANGED_RULES = buildHouseRules(["- Pets are not allowed."]);

describe("GenerateQuiz", () => {
    it("generates, saves and returns version 1 of a building's first quiz", async () => {
        const { useCase, repository, source } = arrange();

        const output = await execute(useCase);

        expect(source.fetchedUrls).toEqual([BUILDING.houseRulesUrl]);
        expect(repository.saved.map(({ version }) => version)).toEqual([1]);
        expect(output).toMatchObject({ buildingId: BUILDING.id, version: 1, houseRulesHash: HOUSE_RULES.contentHash });
    });

    it("generates and returns a full house-rules quiz", async () => {
        const { useCase, repository } = arrange();

        const output = await execute(useCase);

        expect(repository.saved[0]?.strategy).toBe("full");
        expect(output.strategy).toBe("full");
    });

    it("records the models that generated and judged the quiz", async () => {
        const { useCase, repository } = arrange();

        const output = await execute(useCase);

        const models = { generatedBy: GENERATING_MODEL, judgedBy: StubQuestionJudge.MODEL_NAME };
        expect(repository.saved[0]).toMatchObject(models);
        expect(output).toMatchObject(models);
    });

    it("returns plain questions ordered by risk, without the correct answers", async () => {
        const { useCase } = arrange();

        const output = await execute(useCase);

        expect(output.questions.map(({ id, risk }) => [id, risk])).toEqual([
            ["q2", "low"],
            ["q3", "low"],
            ["q4", "low"],
            ["q5", "low"],
            ["q6", "low"],
            ["q1", "high"],
        ]);
        expect(output.questions[5]).toEqual({
            id: "q1",
            text: HARBOR_LOFTS_QUESTIONS[0]?.text,
            options: SHUFFLED_FIRST_OPTIONS,
            risk: "high",
        });
    });

    it("reuses the saved quiz when the house rules did not change, without calling the generator", async () => {
        const { useCase, generator, repository } = arrange({ saved: [buildQuiz(BUILDING.id, 3)] });

        const output = await execute(useCase);

        expect(output).toMatchObject({ version: 3, ...QUIZ_MODELS });
        expect(generator.calls).toBe(0);
        expect(repository.saved).toHaveLength(1);
    });

    it("saves the next version when the house rules changed", async () => {
        const { useCase, repository } = arrange({ houseRules: CHANGED_RULES, saved: [buildQuiz(BUILDING.id, 1)] });

        const output = await execute(useCase);

        expect(output).toMatchObject({ version: 2, houseRulesHash: CHANGED_RULES.contentHash });
        expect(repository.saved.map(({ version }) => version)).toEqual([1, 2]);
    });

    it("passes the generating model to the judge and keeps only the questions it supports", async () => {
        const { useCase, judge } = arrange({ judge: new StubQuestionJudge([2]) });

        const output = await execute(useCase);

        expect(judge.received).toEqual([
            { houseRules: HOUSE_RULES, candidates: GENERATION.quiz.questions, generatingModel: GENERATING_MODEL },
        ]);
        expect(output.questions.map(({ text }) => text)).not.toContain(HARBOR_LOFTS_QUESTIONS[2]?.text);
        expect(output.questions).toHaveLength(5);
    });

    it("regenerates exactly once when too few questions survive, then saves that quiz", async () => {
        const { useCase, generator, repository } = arrange({ generations: [TOO_FEW, GENERATION, GENERATION] });

        const output = await execute(useCase);

        expect(generator.calls).toBe(2);
        expect(output.version).toBe(1);
        expect(repository.saved).toHaveLength(1);
    });

    it("counts judge rejections when deciding there are too few questions", async () => {
        const { useCase, generator } = arrange({
            generations: [GENERATION, GENERATION],
            judge: new StubQuestionJudge([0, 1]),
        });

        await expect(execute(useCase)).rejects.toThrow(QuizUnavailableError);
        expect(generator.calls).toBe(2);
    });

    it("serves the last saved quiz when the regeneration also has too few questions", async () => {
        const saved = buildQuiz(BUILDING.id, 4);
        const { useCase, generator, repository } = arrange({
            houseRules: CHANGED_RULES,
            generations: [TOO_FEW, TOO_FEW, GENERATION],
            saved: [saved],
        });

        const output = await execute(useCase);

        expect(generator.calls).toBe(2);
        expect(output).toMatchObject({ version: 4, houseRulesHash: saved.houseRulesHash });
        expect(repository.saved).toEqual([saved]);
    });

    it.each([
        ["every generating model is down", { generations: [MODELS_DOWN] }],
        ["the house rules cannot be fetched", { houseRules: UNREACHABLE }],
        ["no judge is left", { judge: new StubQuestionJudge(new QuestionJudgingFailedError(["stub/judge: down"])) }],
    ])("serves the last saved quiz when %s", async (_case, scenario: Scenario) => {
        const { useCase, repository } = arrange({
            houseRules: CHANGED_RULES,
            ...scenario,
            saved: [buildQuiz(BUILDING.id, 2)],
        });

        const output = await execute(useCase);

        expect(output.version).toBe(2);
        expect(repository.saved).toHaveLength(1);
    });

    it("throws QuizUnavailableError when nothing is saved and every source is down", async () => {
        const { useCase } = arrange({ houseRules: UNREACHABLE, generations: [MODELS_DOWN] });

        const result = execute(useCase);

        await expect(result).rejects.toThrow(QuizUnavailableError);
        await expect(result).rejects.toMatchObject({ buildingId: BUILDING.id, cause: UNREACHABLE });
    });

    it("throws QuizUnavailableError when nothing is saved and generation fails", async () => {
        const { useCase } = arrange({ generations: [MODELS_DOWN] });

        await expect(execute(useCase)).rejects.toMatchObject({ name: "QuizUnavailableError", cause: MODELS_DOWN });
    });

    it("throws BuildingNotFoundError for an unknown building, without fetching anything", async () => {
        const { useCase, source } = arrange();

        const result = useCase.execute({ buildingId: "nowhere-towers" });

        await expect(result).rejects.toThrow(BuildingNotFoundError);
        expect(source.fetchedUrls).toEqual([]);
    });

    it("lets an unexpected error through even when a saved quiz exists", async () => {
        const bug = new TypeError("Cannot read properties of undefined");
        const { useCase } = arrange({
            houseRules: CHANGED_RULES,
            generations: [bug],
            saved: [buildQuiz(BUILDING.id, 1)],
        });

        await expect(execute(useCase)).rejects.toBe(bug);
    });
});
