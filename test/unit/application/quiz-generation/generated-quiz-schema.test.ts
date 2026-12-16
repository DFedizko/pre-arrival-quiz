import { describe, expect, it } from "vitest";
import {
    generatedQuestionSchema,
    generatedQuizSchema,
} from "../../../../src/application/quiz-generation/generated-quiz-schema.ts";
import { generatedQuestion, HARBOR_LOFTS_QUESTIONS } from "../../../support/generated-quizzes.ts";

const VALID_QUESTION = generatedQuestion({
    text: "When does check-in open?",
    sourceQuote: "Check-in opens at 4:00 PM.",
});

const questionWith = (changes: Record<string, unknown>) => ({ ...VALID_QUESTION, ...changes });

const questions = (count: number) => Array.from({ length: count }, () => VALID_QUESTION);

describe("generatedQuestionSchema", () => {
    it("accepts a well-formed question", () => {
        expect(generatedQuestionSchema.parse(VALID_QUESTION)).toEqual(VALID_QUESTION);
    });

    it("accepts a multiple-answer question", () => {
        expect(
            generatedQuestionSchema.safeParse(questionWith({ correctOptionIds: ["A", "B", "C", "D"] })).success,
        ).toBe(true);
    });

    it.each(["text", "options", "correctOptionIds", "sourceQuote"] as const)(
        "rejects a question without %s",
        (field) => {
            const { [field]: _removed, ...incomplete } = VALID_QUESTION;
            expect(generatedQuestionSchema.safeParse(incomplete).success).toBe(false);
        },
    );

    it.each([
        ["an empty text", { text: "  " }],
        ["an empty source quote", { sourceQuote: "" }],
        ["a text that is not a string", { text: 42 }],
        ["3 options", { options: VALID_QUESTION.options.slice(0, 3) }],
        ["5 options", { options: [...VALID_QUESTION.options, { id: "E", text: "Fifth option" }] }],
        ["an option without text", { options: [...VALID_QUESTION.options.slice(0, 3), { id: "D" }] }],
        ["an option with an empty id", { options: [...VALID_QUESTION.options.slice(0, 3), { id: "", text: "D" }] }],
        ["duplicate option ids", { options: [...VALID_QUESTION.options.slice(0, 3), { id: "A", text: "Again" }] }],
        ["no correct option", { correctOptionIds: [] }],
        ["5 correct options", { correctOptionIds: ["A", "B", "C", "D", "A"] }],
        ["a correct id not among the options", { correctOptionIds: ["A", "Z"] }],
    ])("rejects %s", (_case, changes) => {
        expect(generatedQuestionSchema.safeParse(questionWith(changes)).success).toBe(false);
    });

    it("trims the texts it returns", () => {
        const parsed = generatedQuestionSchema.parse(questionWith({ text: "  When?  " }));
        expect(parsed.text).toBe("When?");
    });
});

describe("generatedQuizSchema", () => {
    it("accepts a quiz of 6 well-formed questions", () => {
        expect(generatedQuizSchema.safeParse({ questions: HARBOR_LOFTS_QUESTIONS }).success).toBe(true);
    });

    it.each([5, 8])("accepts %s questions", (count) => {
        expect(generatedQuizSchema.safeParse({ questions: questions(count) }).success).toBe(true);
    });

    it.each([0, 4, 9])("rejects %s questions", (count) => {
        expect(generatedQuizSchema.safeParse({ questions: questions(count) }).success).toBe(false);
    });

    it.each([null, "a quiz", 42, [], {}])("rejects %j", (output) => {
        expect(generatedQuizSchema.safeParse(output).success).toBe(false);
    });

    it("rejects a quiz with one malformed question", () => {
        const output = { questions: [...questions(5), questionWith({ correctOptionIds: ["Z"] })] };
        expect(generatedQuizSchema.safeParse(output).success).toBe(false);
    });
});
