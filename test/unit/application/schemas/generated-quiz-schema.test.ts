import { describe, expect, it } from "vitest";
import { generatedQuizSchema } from "../../../../src/application/schemas/generated-quiz-schema.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";

const [FIRST] = HARBOR_LOFTS_QUESTIONS;

const parse = (questions: unknown) => generatedQuizSchema.safeParse({ questions });

const withFirst = (changes: Record<string, unknown>) => [{ ...FIRST, ...changes }, ...HARBOR_LOFTS_QUESTIONS.slice(1)];

describe("generatedQuizSchema", () => {
    it("accepts the shape the LLM must return", () => {
        expect(parse(HARBOR_LOFTS_QUESTIONS).success).toBe(true);
    });

    it.each([5, 8])("accepts %s questions", (count) => {
        expect(parse(Array.from({ length: count }, () => FIRST)).success).toBe(true);
    });

    it.each([null, 42, '{"questions": [', [], {}])("rejects output that is not a quiz: %j", (output) => {
        expect(generatedQuizSchema.safeParse(output).success).toBe(false);
    });

    it.each([4, 9])("rejects %s questions", (count) => {
        expect(parse(Array.from({ length: count }, () => FIRST)).success).toBe(false);
    });

    it.each(["text", "options", "correctOptionIds", "sourceQuote", "risk"])(
        "rejects a question without %s",
        (field) => {
            expect(parse(withFirst({ [field]: undefined })).success).toBe(false);
        },
    );

    it.each(["low", "medium", "high"])("accepts the risk %s", (risk) => {
        expect(parse(withFirst({ risk })).success).toBe(true);
    });

    it.each(["extreme", "HIGH", "", 3])("rejects the risk %j", (risk) => {
        expect(parse(withFirst({ risk })).success).toBe(false);
    });

    it.each([
        ["an empty text", { text: "  " }],
        ["an empty source quote", { sourceQuote: "" }],
        ["3 options", { options: FIRST?.options.slice(0, 3) }],
        ["an option without text", { options: [...(FIRST?.options.slice(0, 3) ?? []), { id: "D" }] }],
        ["no correct option", { correctOptionIds: [] }],
        ["5 correct options", { correctOptionIds: ["A", "B", "C", "D", "A"] }],
    ])("rejects a question with %s", (_case, changes) => {
        expect(parse(withFirst(changes)).success).toBe(false);
    });
});
