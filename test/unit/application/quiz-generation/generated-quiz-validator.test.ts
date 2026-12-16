import { describe, expect, it } from "vitest";
import {
    QUIZ_VALIDATION,
    REJECTION_REASONS,
    type GeneratedQuizValidation,
} from "../../../../src/application/quiz-generation/generated-quiz-validation.ts";
import { GeneratedQuizValidator } from "../../../../src/application/quiz-generation/generated-quiz-validator.ts";
import { HouseRules } from "../../../../src/domain/house-rules.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../../support/generated-quizzes.ts";

const CONTENT = [
    "# Sample building rules",
    "",
    "- Check-in opens at **4:00 PM**.",
    "- Quiet hours are **10:00 PM to 8:00 AM** every day.",
    "- A spot must be booked in advance and costs",
    "  **$18 per night**.",
    "- A **$250 security deposit** is held on your card at check-in.",
    "- Smoking and vaping are not allowed anywhere in the building, including balconies.",
    "- Glass and cardboard go to the blue bins on level B1, never in the chute.",
].join("\n");

const HOUSE_RULES = new HouseRules({ content: CONTENT, sourceUrl: "https://example.test/rules.md" });
const TARGET = { houseRules: HOUSE_RULES, buildingId: "sample-building", version: 2 };

const validator = new GeneratedQuizValidator();

const validate = (output: unknown) => validator.validate(output, TARGET);

const withQuestionAt = (index: number, question: unknown) =>
    HARBOR_LOFTS_QUESTIONS.map((original, position) => (position === index ? question : original));

const expectValid = (result: GeneratedQuizValidation) => {
    if (result.outcome !== QUIZ_VALIDATION.VALID) throw new Error(`Expected a valid quiz, got ${result.outcome}`);
    return result;
};

const MADE_UP_QUESTION = generatedQuestion({
    text: "When does check-out end?",
    sourceQuote: "Check-out is possible until 2:00 PM on weekends.",
});

describe("GeneratedQuizValidator", () => {
    describe("a valid generation", () => {
        it("becomes a quiz of the building, version and house-rules hash", () => {
            const { quiz, rejected } = expectValid(validate({ questions: HARBOR_LOFTS_QUESTIONS }));

            expect(quiz.buildingId).toBe("sample-building");
            expect(quiz.version).toBe(2);
            expect(quiz.houseRulesHash).toBe(HOUSE_RULES.contentHash);
            expect(rejected).toEqual([]);
        });

        it("keeps the questions in the generated order with their text, options and source quote", () => {
            const { quiz } = expectValid(validate({ questions: HARBOR_LOFTS_QUESTIONS }));

            expect(quiz.questions.map((question) => question.text)).toEqual(
                HARBOR_LOFTS_QUESTIONS.map((question) => question.text),
            );
            expect(quiz.questions[0]?.sourceQuote).toBe("Check-in opens at **4:00 PM**.");
            expect(quiz.questions[0]?.options).toEqual(HARBOR_LOFTS_QUESTIONS[0]?.options);
        });

        it("numbers the question ids by generated position", () => {
            const { quiz } = expectValid(validate({ questions: HARBOR_LOFTS_QUESTIONS }));

            expect(quiz.questions.map((question) => question.id)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
        });

        it("keeps multiple-answer questions", () => {
            const { quiz } = expectValid(validate({ questions: HARBOR_LOFTS_QUESTIONS }));

            expect(quiz.questions[2]?.isMultipleAnswer).toBe(true);
            expect([...(quiz.questions[2]?.correctOptionIds ?? [])]).toEqual(["A", "C"]);
        });

        it("accepts a quote with different whitespace and emphasis", () => {
            const reformatted = generatedQuestion({
                text: "When are quiet hours?",
                sourceQuote: "quiet   hours are 10:00 pm\nto _8:00 AM_ every day",
            });

            const { quiz } = expectValid(validate({ questions: withQuestionAt(1, reformatted) }));

            expect(quiz.questions).toHaveLength(6);
        });

        it("gives a quiz that scores answers end to end", () => {
            const { quiz } = expectValid(validate({ questions: HARBOR_LOFTS_QUESTIONS }));
            const answers = new Map(quiz.questions.map((question) => [question.id, [...question.correctOptionIds]]));

            expect(quiz.scoreAnswers(answers).percentage).toBe(100);
        });
    });

    describe("a malformed generation", () => {
        it.each([
            ["null", null],
            ["a number", 42],
            ["an array", HARBOR_LOFTS_QUESTIONS],
            ["broken JSON text", '{"questions": ['],
            ["an object without questions", { quiz: HARBOR_LOFTS_QUESTIONS }],
            ["questions that are not a list", { questions: "six questions" }],
            ["9 questions", { questions: [...HARBOR_LOFTS_QUESTIONS, ...HARBOR_LOFTS_QUESTIONS.slice(0, 3)] }],
        ])("is malformed when it is %s, without throwing", (_case, output) => {
            const result = validate(output);

            expect(result.outcome).toBe(QUIZ_VALIDATION.MALFORMED);
            expect(result.outcome === QUIZ_VALIDATION.MALFORMED && result.details).not.toBe("");
        });
    });

    describe("rejected questions", () => {
        it.each([
            ["3 options", { ...HARBOR_LOFTS_QUESTIONS[3], options: HARBOR_LOFTS_QUESTIONS[3]?.options.slice(0, 3) }],
            ["a correct id not among the options", { ...HARBOR_LOFTS_QUESTIONS[3], correctOptionIds: ["Z"] }],
            ["no source quote", { ...HARBOR_LOFTS_QUESTIONS[3], sourceQuote: undefined }],
            ["no text", { ...HARBOR_LOFTS_QUESTIONS[3], text: "" }],
            ["not an object", "What is the deposit?"],
        ])("drops a question with %s and says why", (_case, malformed) => {
            const { quiz, rejected } = expectValid(validate({ questions: withQuestionAt(3, malformed) }));

            expect(quiz.questions.map((question) => question.id)).toEqual(["q1", "q2", "q3", "q5", "q6"]);
            expect(rejected).toEqual([
                { index: 3, reason: REJECTION_REASONS.INVALID_SHAPE, details: expect.any(String) },
            ]);
        });

        it("drops a question whose quote is made up", () => {
            const { rejected } = expectValid(validate({ questions: withQuestionAt(0, MADE_UP_QUESTION) }));

            expect(rejected).toEqual([
                { index: 0, reason: REJECTION_REASONS.QUOTE_NOT_FOUND, details: expect.any(String) },
            ]);
        });

        it("drops a question whose quote is too short to prove anything", () => {
            const shortQuote = generatedQuestion({ text: "When does check-in open?", sourceQuote: "4:00 PM" });

            const { rejected } = expectValid(validate({ questions: withQuestionAt(0, shortQuote) }));

            expect(rejected).toEqual([
                { index: 0, reason: REJECTION_REASONS.QUOTE_TOO_SHORT, details: expect.any(String) },
            ]);
        });
    });

    describe("too few valid questions", () => {
        it("builds a quiz when exactly 5 questions survive", () => {
            const { quiz } = expectValid(validate({ questions: withQuestionAt(5, MADE_UP_QUESTION) }));

            expect(quiz.questions).toHaveLength(5);
        });

        it("reports not enough questions when only 4 survive", () => {
            const withoutOptions = { ...HARBOR_LOFTS_QUESTIONS[0], options: [] };
            const questions = withQuestionAt(5, MADE_UP_QUESTION).map((question, index) =>
                index === 0 ? withoutOptions : question,
            );

            const result = validate({ questions });

            expect(result).toEqual({
                outcome: QUIZ_VALIDATION.NOT_ENOUGH_QUESTIONS,
                validCount: 4,
                rejected: [
                    { index: 0, reason: REJECTION_REASONS.INVALID_SHAPE, details: expect.any(String) },
                    { index: 5, reason: REJECTION_REASONS.QUOTE_NOT_FOUND, details: expect.any(String) },
                ],
            });
        });

        it("reports not enough questions when the model returns only 3", () => {
            const result = validate({ questions: HARBOR_LOFTS_QUESTIONS.slice(0, 3) });

            expect(result).toEqual({ outcome: QUIZ_VALIDATION.NOT_ENOUGH_QUESTIONS, validCount: 3, rejected: [] });
        });
    });
});
