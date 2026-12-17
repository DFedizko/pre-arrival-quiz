import { describe, expect, it } from "vitest";
import { NotEnoughQuestionsError } from "../../../src/domain/errors/not-enough-questions-error.ts";
import type { QuestionRisk } from "../../../src/domain/question-risk.ts";
import { Quiz } from "../../../src/domain/quiz.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../__fixtures__/generated-quizzes.fixture.ts";
import { HOUSE_RULES } from "../__fixtures__/house-rules.fixture.ts";

const MADE_UP = generatedQuestion({ text: "When is check-out?", sourceQuote: "Check-out is possible until 2:00 PM." });

const replaceAt = (index: number, candidate: (typeof HARBOR_LOFTS_QUESTIONS)[number]) =>
    HARBOR_LOFTS_QUESTIONS.map((original, position) => (position === index ? candidate : original));

const MODELS = { generatedBy: "stub/generator", judgedBy: "stub/judge" };

const build = (candidates: typeof HARBOR_LOFTS_QUESTIONS) =>
    Quiz.create({ buildingId: "sample", version: 2, houseRules: HOUSE_RULES, ...MODELS, candidates });

const ids = (quiz: Quiz) => quiz.questions.map((question) => question.id);

const correctTexts = (quiz: Quiz) =>
    quiz.questions.map((question) =>
        question.options.filter(({ id }) => question.correctOptionIds.has(id)).map(({ text }) => text),
    );

const firstCorrectPosition = (question: Quiz["questions"][number]) =>
    question.options.findIndex(({ id }) => question.correctOptionIds.has(id));

const idsOf = (quiz: Quiz, questionId: string, texts: readonly string[]) =>
    quiz.questions
        .find(({ id }) => id === questionId)
        ?.options.filter(({ text }) => texts.includes(text))
        .map(({ id }) => id) ?? [];

const ANSWER_FIRST = HARBOR_LOFTS_QUESTIONS.map((candidate) => ({ ...candidate, correctOptionIds: ["A"] }));

const withRisks = (risks: readonly QuestionRisk[]) =>
    HARBOR_LOFTS_QUESTIONS.map((candidate, index) => ({ ...candidate, risk: risks[index] ?? candidate.risk }));

describe("Quiz.create", () => {
    it("builds a quiz of the building, version, hash and models, in generated order", () => {
        const { quiz, rejected } = build(HARBOR_LOFTS_QUESTIONS);

        expect(quiz).toMatchObject({ buildingId: "sample", version: 2, houseRulesHash: HOUSE_RULES.contentHash });
        expect(quiz).toMatchObject(MODELS);
        expect(ids(quiz)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
        expect(quiz.questions[2]).toMatchObject({ text: HARBOR_LOFTS_QUESTIONS[2]?.text, isMultipleAnswer: true });
        expect(rejected).toEqual([]);
    });

    it("builds a full quiz by default and a past-mistakes quiz when asked", () => {
        const pastMistakes = Quiz.create({
            buildingId: "sample",
            version: 3,
            houseRules: HOUSE_RULES,
            ...MODELS,
            candidates: HARBOR_LOFTS_QUESTIONS,
            strategy: "past-mistakes",
        }).quiz;

        expect(build(HARBOR_LOFTS_QUESTIONS).quiz.strategy).toBe("full");
        expect(pastMistakes.strategy).toBe("past-mistakes");
    });

    it("orders the questions from low to high risk, keeping ids and generated order within a risk", () => {
        const candidates = withRisks(["high", "low", "medium", "low", "high", "medium"]);

        const { quiz } = build(candidates);

        expect(ids(quiz)).toEqual(["q2", "q4", "q3", "q6", "q1", "q5"]);
        expect(quiz.questions.map((question) => question.risk)).toEqual([
            "low",
            "low",
            "medium",
            "medium",
            "high",
            "high",
        ]);
    });

    it("sorts only the kept questions by risk", () => {
        const candidates = withRisks(["high", "low", "high", "low", "low", "low"]).map((candidate, index) =>
            index === 1 ? { ...MADE_UP, risk: "low" as const } : candidate,
        );

        expect(ids(build(candidates).quiz)).toEqual(["q4", "q5", "q6", "q1", "q3"]);
    });

    it("accepts a quote with different whitespace and emphasis", () => {
        const reformatted = { ...MADE_UP, sourceQuote: "quiet   hours are 10:00 pm\nto _8:00 AM_ every day" };

        expect(build(replaceAt(1, reformatted)).rejected).toEqual([]);
    });

    it("drops a candidate whose quote the house rules do not support", () => {
        const { quiz, rejected } = build(replaceAt(0, MADE_UP));

        expect(ids(quiz)).toEqual(["q2", "q3", "q4", "q5", "q6"]);
        expect(rejected).toEqual([{ index: 0, reason: expect.stringContaining("quote") }]);
    });

    it.each([
        ["a correct id not among the options", { correctOptionIds: ["Z"] }],
        [
            "duplicate option ids",
            { options: HARBOR_LOFTS_QUESTIONS[0]?.options.map((option) => ({ ...option, id: "A" })) },
        ],
    ])("drops a candidate with %s", (_case, changes) => {
        const { rejected } = build(replaceAt(3, { ...HARBOR_LOFTS_QUESTIONS[3], ...changes } as typeof MADE_UP));

        expect(rejected).toEqual([{ index: 3, reason: expect.any(String) }]);
    });

    it("builds a quiz when exactly 5 candidates survive", () => {
        expect(build(replaceAt(5, MADE_UP)).quiz.questions).toHaveLength(5);
    });

    it("throws NotEnoughQuestionsError with the rejected candidates when only 4 survive", () => {
        const candidates = replaceAt(5, MADE_UP).map((candidate, index) => (index === 0 ? MADE_UP : candidate));

        const error = (() => {
            try {
                build(candidates);
            } catch (thrown) {
                return thrown;
            }
        })();

        expect(error).toBeInstanceOf(NotEnoughQuestionsError);
        expect(error).toMatchObject({ validCount: 4, rejected: [{ index: 0 }, { index: 5 }] });
    });

    it("lets an error that is not a domain error through", () => {
        const broken = { ...MADE_UP, sourceQuote: HARBOR_LOFTS_QUESTIONS[0]?.sourceQuote ?? "", options: null };

        expect(() => build(replaceAt(0, broken as unknown as typeof MADE_UP))).toThrow(TypeError);
    });

    it("keeps every right answer on the option text the model marked right", () => {
        const { quiz } = build(HARBOR_LOFTS_QUESTIONS);

        expect(correctTexts(quiz)).toEqual([
            ["First option"],
            ["First option"],
            ["First option", "Third option"],
            ["First option"],
            ["First option"],
            ["Second option", "Fourth option"],
        ]);
    });

    it("labels the options A to D in the order they are shown", () => {
        const { quiz } = build(HARBOR_LOFTS_QUESTIONS);

        expect(quiz.questions.map((question) => question.options.map(({ id }) => id))).toEqual(
            Array.from({ length: 6 }, () => ["A", "B", "C", "D"]),
        );
    });

    it("spreads right answers the model always wrote first over several positions", () => {
        const { quiz } = build(ANSWER_FIRST);

        expect(new Set(quiz.questions.map(firstCorrectPosition)).size).toBeGreaterThanOrEqual(2);
    });

    it("shows the same option order when the same candidates are built twice", () => {
        const [first, second] = [build(HARBOR_LOFTS_QUESTIONS), build(HARBOR_LOFTS_QUESTIONS)];

        expect(first.quiz.questions).toEqual(second.quiz.questions);
    });

    it("gives a quiz that scores answers end to end", () => {
        const { quiz } = build(HARBOR_LOFTS_QUESTIONS);
        const answers = new Map([
            ["q1", idsOf(quiz, "q1", ["First option"])],
            ["q3", idsOf(quiz, "q3", ["First option"])],
        ]);
        const handValue = (4 * 1 + 2 * 1.21) / (1 + 1.1 + 1.21 + 1.331 + 1.4641 + 1.61051);
        expect(handValue).toBeCloseTo(0.8321, 4);

        expect(quiz.scoreAnswers(answers)).toEqual({ value: 0.83, percentage: 20.8 });
    });
});
