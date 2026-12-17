import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/errors/domain-error.ts";
import { Quiz, type QuizProps } from "../../../src/domain/quiz.ts";
import { QuizStrategy } from "../../../src/domain/quiz-strategy.ts";
import { buildQuestion, buildQuestions } from "./__fixtures__/questions.fixture.ts";

const BUILDING_ID = "harbor-lofts";
const HOUSE_RULES_HASH = "a".repeat(64);
const GENERATED_BY = "groq/openai/gpt-oss-120b";
const JUDGED_BY = "groq/qwen/qwen3-32b";

const createQuiz = (props: Partial<QuizProps> = {}) =>
    new Quiz({
        buildingId: BUILDING_ID,
        version: 1,
        houseRulesHash: HOUSE_RULES_HASH,
        generatedBy: GENERATED_BY,
        judgedBy: JUDGED_BY,
        questions: buildQuestions(5),
        ...props,
    });

const MISSED_ANSWER_CONTRIBUTION = 0;

const MIXED_QUESTIONS = [
    buildQuestion("q1", ["A"]),
    buildQuestion("q2", ["A", "B"]),
    buildQuestion("q3", ["A"]),
    buildQuestion("q4", ["A", "B", "C"]),
    buildQuestion("q5", ["A"]),
];

const MIXED_ANSWERS = new Map([
    ["q1", ["A"]],
    ["q2", ["A"]],
    ["q4", ["A", "B"]],
    ["q5", ["B"]],
]);

describe("Quiz", () => {
    describe("construction", () => {
        it("keeps its building, version, house-rules hash and ordered questions", () => {
            const questions = buildQuestions(6);
            const quiz = createQuiz({ version: 3, questions });

            expect(quiz.buildingId).toBe(BUILDING_ID);
            expect(quiz.version).toBe(3);
            expect(quiz.houseRulesHash).toBe(HOUSE_RULES_HASH);
            expect(quiz.questions.map((question) => question.id)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
        });

        it.each([5, 8])("accepts %s questions", (count) => {
            expect(createQuiz({ questions: buildQuestions(count) }).questions).toHaveLength(count);
        });

        it.each([0, 4, 9])("rejects %s questions", (count) => {
            expect(() => createQuiz({ questions: buildQuestions(count) })).toThrow(DomainError);
        });

        it("owns the 5 to 8 question rule", () => {
            expect(Quiz.MIN_QUESTIONS).toBe(5);
            expect(Quiz.MAX_QUESTIONS).toBe(8);
        });

        it("rejects two questions with the same id", () => {
            const questions = [...buildQuestions(4), buildQuestion("q1")];
            expect(() => createQuiz({ questions })).toThrow(DomainError);
        });

        it.each([0, -1, 1.5, Number.NaN])("rejects version %s", (version) => {
            expect(() => createQuiz({ version })).toThrow(DomainError);
        });

        it.each(["", "  "])("rejects an empty building id %j", (buildingId) => {
            expect(() => createQuiz({ buildingId })).toThrow(DomainError);
        });

        it.each(["", "  "])("rejects an empty house-rules hash %j", (houseRulesHash) => {
            expect(() => createQuiz({ houseRulesHash })).toThrow(DomainError);
        });

        it("keeps the models that generated and judged it", () => {
            const quiz = createQuiz();

            expect(quiz).toMatchObject({ generatedBy: GENERATED_BY, judgedBy: JUDGED_BY });
        });

        it.each(["", "  "])("rejects an empty generating model %j", (generatedBy) => {
            expect(() => createQuiz({ generatedBy })).toThrow(DomainError);
        });

        it.each(["", "  "])("rejects an empty judging model %j", (judgedBy) => {
            expect(() => createQuiz({ judgedBy })).toThrow(DomainError);
        });

        it("is a full house-rules quiz unless told otherwise", () => {
            expect(createQuiz().strategy).toBe(QuizStrategy.FULL);
        });

        it("keeps the past-mistakes strategy", () => {
            expect(createQuiz({ strategy: QuizStrategy.PAST_MISTAKES }).strategy).toBe("past-mistakes");
        });

        it("rejects an unknown strategy", () => {
            const strategy = "by-risk" as QuizStrategy;

            expect(() => createQuiz({ strategy })).toThrow(DomainError);
        });
    });

    describe("immutability", () => {
        it("freezes itself and its questions", () => {
            const quiz = createQuiz();

            expect(Object.isFrozen(quiz)).toBe(true);
            expect(Object.isFrozen(quiz.questions)).toBe(true);
        });

        it("is not changed when the array it was built from changes", () => {
            const questions = buildQuestions(5);
            const quiz = createQuiz({ questions });

            questions.reverse();

            expect(quiz.questions[0]?.id).toBe("q1");
        });
    });

    describe("weights", () => {
        it("gives one frozen weight per question, in question order", () => {
            const quiz = createQuiz({ questions: buildQuestions(6) });

            expect(Object.isFrozen(quiz.weights)).toBe(true);
            expect(quiz.weights).toHaveLength(6);
            expect(quiz.weights[0]).toBe(1);
            expect(quiz.weights[5]).toBeCloseTo(1.61051);
        });
    });

    describe("scoreAnswers", () => {
        it("scores a mixed attempt, checked by hand", () => {
            const quiz = createQuiz({ questions: MIXED_QUESTIONS });
            const handWeightedSum =
                4 * 1 + 2 * 1.1 + MISSED_ANSWER_CONTRIBUTION + (8 / 3) * 1.331 + MISSED_ANSWER_CONTRIBUTION;
            const handWeightsSum = 1 + 1.1 + 1.21 + 1.331 + 1.4641;
            expect(handWeightedSum / handWeightsSum).toBeCloseTo(1.5969, 4);

            const finalScore = quiz.scoreAnswers(MIXED_ANSWERS);

            expect(finalScore.value).toBe(1.6);
            expect(finalScore.percentage).toBe(39.92);
        });

        it("weighs later questions more than earlier ones", () => {
            const quiz = createQuiz({ questions: buildQuestions(6) });
            const handValue = (4 * (1.21 + 1.331 + 1.4641 + 1.61051)) / (1 + 1.1 + 1.21 + 1.331 + 1.4641 + 1.61051);
            expect(handValue).toBeCloseTo(2.9113, 4);

            const lateRight = quiz.scoreAnswers(
                new Map([
                    ["q3", ["A"]],
                    ["q4", ["A"]],
                    ["q5", ["A"]],
                    ["q6", ["A"]],
                ]),
            );

            expect(lateRight.value).toBe(2.91);
            expect(lateRight.percentage).toBe(72.78);
        });

        it("is 4 and 100% when every answer is correct", () => {
            const quiz = createQuiz({ questions: buildQuestions(8) });
            const answers = new Map(quiz.questions.map((question) => [question.id, ["A"]]));

            expect(quiz.scoreAnswers(answers).percentage).toBe(100);
        });

        it("scores 0 when no question is answered", () => {
            expect(createQuiz().scoreAnswers(new Map()).value).toBe(0);
        });

        it("rejects an answer to a question that is not in the quiz", () => {
            const answers = new Map([["q99", ["A"]]]);
            expect(() => createQuiz().scoreAnswers(answers)).toThrow(DomainError);
        });

        it("rejects a selected option that is not in the question", () => {
            const answers = new Map([["q1", ["Z"]]]);
            expect(() => createQuiz().scoreAnswers(answers)).toThrow(DomainError);
        });
    });
});
