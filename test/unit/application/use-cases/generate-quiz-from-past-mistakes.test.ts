import { describe, expect, it } from "vitest";
import { BuildingNotFoundError } from "../../../../src/application/errors/building-not-found-error.ts";
import { NoCommonMistakesError } from "../../../../src/application/errors/no-common-mistakes-error.ts";
import { NotEnoughFirstAttemptsError } from "../../../../src/application/errors/not-enough-first-attempts-error.ts";
import { QuestionJudgingFailedError } from "../../../../src/application/errors/question-judging-failed-error.ts";
import { QuizGenerationFailedError } from "../../../../src/application/errors/quiz-generation-failed-error.ts";
import { QuizUnavailableError } from "../../../../src/application/errors/quiz-unavailable-error.ts";
import type { QuestionMissStats } from "../../../../src/application/ports/most-missed-report-query.ts";
import type { QuizGeneration } from "../../../../src/application/ports/quiz-generator.ts";
import { GenerateQuizFromPastMistakes } from "../../../../src/application/use-cases/generate-quiz-from-past-mistakes.ts";
import type { HouseRules } from "../../../../src/domain/house-rules.ts";
import type { Quiz } from "../../../../src/domain/quiz.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";
import { StubQuestionJudge } from "../../../__stubs__/question-judge.stub.ts";
import { StubQuizGenerator } from "../../../__stubs__/quiz-generator.stub.ts";
import { HOUSE_RULES } from "../../__fixtures__/house-rules.fixture.ts";
import { buildQuiz } from "../../__fixtures__/quizzes.fixture.ts";
import { UNREACHABLE } from "./__fixtures__/attempt-use-cases.fixture.ts";
import { InMemoryQuizRepository } from "./__fakes__/in-memory-quiz-repository.fake.ts";
import { StubBuildingCatalog } from "./__stubs__/building-catalog.stub.ts";
import { StubHouseRulesSource } from "./__stubs__/house-rules-source.stub.ts";
import { StubMostMissedReportQuery } from "./__stubs__/most-missed-report-query.stub.ts";

const BUILDING = { id: "harbor-lofts", name: "Harbor Lofts", houseRulesUrl: "https://example.test/harbor.md" };

const [CHECK_IN, QUIET_HOURS, GARAGE, DEPOSIT, SMOKING, GLASS] = HARBOR_LOFTS_QUESTIONS.map(
    ({ text, sourceQuote }, index) => ({ id: `q${index + 1}`, text, sourceQuote }),
);

const missed = (
    question: typeof CHECK_IN,
    missedCount: number,
    firstAttempts = 5,
    wrongOption = "Second option",
): QuestionMissStats => ({
    id: question?.id ?? "",
    text: question?.text ?? "",
    sourceQuote: question?.sourceQuote ?? "",
    risk: "low",
    firstAttempts,
    missedCount,
    mostPickedWrongOption: missedCount ? { id: "B", text: wrongOption, count: missedCount } : null,
    mostPickedRightCount: firstAttempts - missedCount,
});

const TWO_OF_FIVE_MISS_QUIET_HOURS = [missed(QUIET_HOURS, 2), missed(CHECK_IN, 1), missed(GARAGE, 0)];

const GENERATION: QuizGeneration = { modelName: "stub/generator", quiz: { questions: HARBOR_LOFTS_QUESTIONS } };

const WITHOUT_GLASS: QuizGeneration = {
    modelName: "stub/generator",
    quiz: { questions: HARBOR_LOFTS_QUESTIONS.slice(0, 5) },
};

const MADE_UP = generatedQuestion({ text: "When is check-out?", sourceQuote: "Check-out is possible until 2:00 PM." });

const TOO_FEW: QuizGeneration = {
    modelName: "stub/generator",
    quiz: { questions: [...HARBOR_LOFTS_QUESTIONS.slice(0, 3), MADE_UP, MADE_UP] },
};

type Scenario = {
    readonly stats?: readonly QuestionMissStats[];
    readonly saved?: readonly Quiz[];
    readonly houseRules?: HouseRules | Error;
    readonly generations?: readonly (QuizGeneration | Error)[];
    readonly judge?: StubQuestionJudge;
};

const arrange = ({
    stats = TWO_OF_FIVE_MISS_QUIET_HOURS,
    saved = [buildQuiz(BUILDING.id, 1), buildQuiz(BUILDING.id, 2)],
    houseRules = HOUSE_RULES,
    generations = [GENERATION],
    judge = new StubQuestionJudge(),
}: Scenario = {}) => {
    const quizzes = new InMemoryQuizRepository();
    quizzes.saved.push(...saved);
    const generator = new StubQuizGenerator(generations);
    const report = new StubMostMissedReportQuery(stats);
    const source = new StubHouseRulesSource(houseRules);
    const useCase = new GenerateQuizFromPastMistakes(
        new StubBuildingCatalog([BUILDING]),
        source,
        generator,
        judge,
        quizzes,
        report,
    );
    return { useCase, quizzes, generator, report, source, judge };
};

const execute = (useCase: GenerateQuizFromPastMistakes) => useCase.execute({ buildingId: BUILDING.id });

describe("GenerateQuizFromPastMistakes", () => {
    it("owns the thresholds that keep one isolated mistake from reshaping the quiz", () => {
        expect(GenerateQuizFromPastMistakes.MIN_FIRST_ATTEMPTS).toBe(5);
        expect(GenerateQuizFromPastMistakes.MIN_MISSED_PERCENTAGE).toBe(30);
        expect(GenerateQuizFromPastMistakes.MAX_FOCUS_RULES).toBe(5);
    });

    it("reads the first-attempt report of the latest version", async () => {
        const { useCase, report } = arrange();

        await execute(useCase);

        expect(report.received).toEqual([{ buildingId: BUILDING.id, version: 2 }]);
    });

    it("generates when 2 of 5 guests missed the same rule, focused on that rule", async () => {
        const { useCase, generator } = arrange();

        await execute(useCase);

        expect(generator.focuses).toEqual([
            [
                {
                    text: QUIET_HOURS?.text,
                    sourceQuote: QUIET_HOURS?.sourceQuote,
                    missedPercentage: 40,
                    mostPickedWrongOption: "Second option",
                },
            ],
        ]);
    });

    it("focuses on at most 5 rules, most missed first", async () => {
        const stats = [
            missed(CHECK_IN, 2),
            missed(QUIET_HOURS, 5),
            missed(GARAGE, 3),
            missed(DEPOSIT, 4),
            missed(SMOKING, 2),
            missed(GLASS, 2),
        ];
        const { useCase, generator } = arrange({ stats });

        await execute(useCase);

        const focus = generator.focuses[0] ?? [];
        expect(focus.map(({ missedPercentage }) => missedPercentage)).toEqual([100, 80, 60, 40, 40]);
        expect(focus.map(({ text }) => text)).toEqual([
            QUIET_HOURS?.text,
            DEPOSIT?.text,
            GARAGE?.text,
            CHECK_IN?.text,
            SMOKING?.text,
        ]);
    });

    it("keeps a rule missed by 2 of 6 guests, with its share rounded", async () => {
        const { useCase, generator } = arrange({ stats: [missed(QUIET_HOURS, 0, 6), missed(GARAGE, 2, 6)] });

        await execute(useCase);

        expect(generator.focuses[0]).toEqual([
            expect.objectContaining({ text: GARAGE?.text, missedPercentage: 33.33 }),
        ]);
    });

    it("creates the next version even when the house rules did not change", async () => {
        const { useCase, quizzes } = arrange();

        const output = await execute(useCase);

        expect(output).toMatchObject({ version: 3, houseRulesHash: HOUSE_RULES.contentHash });
        expect(quizzes.saved.map(({ version, strategy }) => [version, strategy])).toEqual([
            [1, "full"],
            [2, "full"],
            [3, "past-mistakes"],
        ]);
    });

    it("returns the new quiz without correct answers, with its strategy and models", async () => {
        const { useCase } = arrange();

        const output = await execute(useCase);

        expect(output).toMatchObject({
            buildingId: BUILDING.id,
            strategy: "past-mistakes",
            generatedBy: "stub/generator",
            judgedBy: StubQuestionJudge.MODEL_NAME,
        });
        expect(output.questions[0]).toEqual({
            id: "q1",
            text: HARBOR_LOFTS_QUESTIONS[0]?.text,
            options: HARBOR_LOFTS_QUESTIONS[0]?.options,
            risk: "low",
        });
    });

    it("counts the focus rules the new questions cover by their source quotes", async () => {
        const stats = [missed(GLASS, 4), missed(QUIET_HOURS, 2)];
        const { useCase } = arrange({ stats, generations: [WITHOUT_GLASS] });

        const { coverage } = await execute(useCase);

        expect(coverage).toEqual({
            covered: 1,
            total: 2,
            rules: [
                expect.objectContaining({ sourceQuote: GLASS?.sourceQuote, missedPercentage: 80, covered: false }),
                expect.objectContaining({ sourceQuote: QUIET_HOURS?.sourceQuote, missedPercentage: 40, covered: true }),
            ],
        });
    });

    it("judges without the generating model and regenerates once when too few questions survive", async () => {
        const { useCase, generator, judge } = arrange({ generations: [TOO_FEW, GENERATION] });

        const output = await execute(useCase);

        expect(generator.calls).toBe(2);
        expect(generator.focuses[1]).toEqual(generator.focuses[0]);
        expect(judge.received.map(({ generatingModel }) => generatingModel)).toEqual([
            "stub/generator",
            "stub/generator",
        ]);
        expect(output.version).toBe(3);
    });

    it("throws NotEnoughFirstAttemptsError with the count when fewer than 5 guests answered", async () => {
        const { useCase, generator, source, quizzes } = arrange({ stats: [missed(QUIET_HOURS, 2, 2)] });

        const result = execute(useCase);

        await expect(result).rejects.toThrow(NotEnoughFirstAttemptsError);
        await expect(result).rejects.toMatchObject({
            firstAttempts: 2,
            minimum: 5,
            message: "3 more guests needed before generating from past mistakes (2 of 5)",
        });
        expect(generator.calls).toBe(0);
        expect(source.fetchedUrls).toEqual([]);
        expect(quizzes.saved).toHaveLength(2);
    });

    it("counts no first attempt when no guest has submitted yet", async () => {
        const { useCase, generator } = arrange({ stats: [] });

        await expect(execute(useCase)).rejects.toMatchObject({ firstAttempts: 0, minimum: 5 });
        expect(generator.calls).toBe(0);
    });

    it("says one more guest when only one is missing", async () => {
        const { useCase } = arrange({ stats: [missed(QUIET_HOURS, 2, 4)] });

        await expect(execute(useCase)).rejects.toThrow("1 more guest needed before generating from past mistakes");
    });

    it("throws NoCommonMistakesError when 4 guests scored 100% and 1 missed one rule", async () => {
        const { useCase, generator, quizzes } = arrange({ stats: [missed(QUIET_HOURS, 1), missed(GARAGE, 0)] });

        const result = execute(useCase);

        await expect(result).rejects.toThrow(NoCommonMistakesError);
        await expect(result).rejects.toThrow("No rule was missed by enough guests: the current quiz is working");
        expect(generator.calls).toBe(0);
        expect(quizzes.saved).toHaveLength(2);
    });

    it("throws QuizUnavailableError without a quiz to learn from", async () => {
        const { useCase, generator } = arrange({ saved: [] });

        await expect(execute(useCase)).rejects.toThrow(QuizUnavailableError);
        expect(generator.calls).toBe(0);
    });

    it.each([
        ["the house rules cannot be fetched", { houseRules: UNREACHABLE }, UNREACHABLE],
        ["every generating model is down", { generations: [new QuizGenerationFailedError(["down"])] }, undefined],
        ["no judge is left", { judge: new StubQuestionJudge(new QuestionJudgingFailedError(["down"])) }, undefined],
        ["the regeneration has too few questions too", { generations: [TOO_FEW, TOO_FEW] }, undefined],
    ])("throws QuizUnavailableError instead of serving the old version when %s", async (_case, scenario, cause) => {
        const { useCase, quizzes } = arrange(scenario);

        const result = execute(useCase);

        await expect(result).rejects.toThrow(QuizUnavailableError);
        if (cause) await expect(result).rejects.toMatchObject({ cause });
        expect(quizzes.saved).toHaveLength(2);
    });

    it("lets an unexpected error through", async () => {
        const bug = new TypeError("Cannot read properties of undefined");
        const { useCase } = arrange({ generations: [bug] });

        await expect(execute(useCase)).rejects.toBe(bug);
    });

    it("throws BuildingNotFoundError for an unknown building", async () => {
        const { useCase, report } = arrange();

        await expect(useCase.execute({ buildingId: "nowhere-towers" })).rejects.toThrow(BuildingNotFoundError);
        expect(report.received).toEqual([]);
    });
});
