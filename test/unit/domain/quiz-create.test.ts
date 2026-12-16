import { describe, expect, it } from "vitest";
import { HouseRules } from "../../../src/domain/house-rules.ts";
import { NotEnoughQuestionsError } from "../../../src/domain/errors/not-enough-questions-error.ts";
import type { QuestionRisk } from "../../../src/domain/question-risk.ts";
import { Quiz } from "../../../src/domain/quiz.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../__fixtures__/generated-quizzes.fixture.ts";

const HOUSE_RULES = new HouseRules({
    sourceUrl: "https://example.test/rules.md",
    content: [
        "- Check-in opens at **4:00 PM**.",
        "- Quiet hours are **10:00 PM to 8:00 AM** every day.",
        "- A spot must be booked in advance and costs",
        "  **$18 per night**.",
        "- A **$250 security deposit** is held on your card at check-in.",
        "- Smoking and vaping are not allowed anywhere in the building, including balconies.",
        "- Glass and cardboard go to the blue bins on level B1, never in the chute.",
    ].join("\n"),
});

const MADE_UP = generatedQuestion({ text: "When is check-out?", sourceQuote: "Check-out is possible until 2:00 PM." });

const replaceAt = (index: number, candidate: (typeof HARBOR_LOFTS_QUESTIONS)[number]) =>
    HARBOR_LOFTS_QUESTIONS.map((original, position) => (position === index ? candidate : original));

const build = (candidates: typeof HARBOR_LOFTS_QUESTIONS) =>
    Quiz.create({ buildingId: "sample", version: 2, houseRules: HOUSE_RULES, candidates });

const ids = (quiz: Quiz) => quiz.questions.map((question) => question.id);

const withRisks = (risks: readonly QuestionRisk[]) =>
    HARBOR_LOFTS_QUESTIONS.map((candidate, index) => ({ ...candidate, risk: risks[index] ?? candidate.risk }));

describe("Quiz.create", () => {
    it("builds a quiz of the building, version and house-rules hash, in generated order", () => {
        const { quiz, rejected } = build(HARBOR_LOFTS_QUESTIONS);

        expect(quiz).toMatchObject({ buildingId: "sample", version: 2, houseRulesHash: HOUSE_RULES.contentHash });
        expect(ids(quiz)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
        expect(quiz.questions[2]).toMatchObject({ text: HARBOR_LOFTS_QUESTIONS[2]?.text, isMultipleAnswer: true });
        expect(rejected).toEqual([]);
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

    it("gives a quiz that scores answers end to end", () => {
        const { quiz } = build(HARBOR_LOFTS_QUESTIONS);
        const answers = new Map([
            ["q1", ["A"]],
            ["q3", ["A"]],
        ]);
        const handValue = (4 * 1 + 2 * 1.21) / (1 + 1.1 + 1.21 + 1.331 + 1.4641 + 1.61051);
        expect(handValue).toBeCloseTo(0.8321, 4);

        expect(quiz.scoreAnswers(answers)).toEqual({ value: 0.83, percentage: 20.8 });
    });
});
