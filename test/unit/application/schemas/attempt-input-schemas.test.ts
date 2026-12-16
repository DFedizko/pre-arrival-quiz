import { describe, expect, it } from "vitest";
import { getAttemptInputSchema } from "../../../../src/application/schemas/get-attempt-input-schema.ts";
import { startAttemptInputSchema } from "../../../../src/application/schemas/start-attempt-input-schema.ts";
import { startRetakeInputSchema } from "../../../../src/application/schemas/start-retake-input-schema.ts";
import { submitAttemptInputSchema } from "../../../../src/application/schemas/submit-attempt-input-schema.ts";

const ANSWERS = [
    { questionId: "q1", optionIds: ["A", "C"] },
    { questionId: "q2", optionIds: [] },
];

describe("startAttemptInputSchema", () => {
    it("accepts a building id and a guest reference, trimmed", () => {
        const input = { buildingId: " pine-court ", guestReference: " guest-0042 " };

        expect(startAttemptInputSchema.parse(input)).toEqual({
            buildingId: "pine-court",
            guestReference: "guest-0042",
        });
    });

    it.each([{}, { buildingId: "pine-court" }, { buildingId: "pine-court", guestReference: "  " }, null])(
        "rejects %j",
        (input) => {
            expect(startAttemptInputSchema.safeParse(input).success).toBe(false);
        },
    );
});

describe.each([
    ["getAttemptInputSchema", getAttemptInputSchema],
    ["startRetakeInputSchema", startRetakeInputSchema],
])("%s", (_name, schema) => {
    it("accepts an attempt id", () => {
        expect(schema.parse({ attemptId: "a-1" })).toEqual({ attemptId: "a-1" });
    });

    it.each([{}, { attemptId: "" }, { attemptId: 7 }])("rejects %j", (input) => {
        expect(schema.safeParse(input).success).toBe(false);
    });
});

describe("submitAttemptInputSchema", () => {
    it("accepts one answer per question, an empty selection included", () => {
        const input = { attemptId: "a-1", answers: ANSWERS };

        expect(submitAttemptInputSchema.parse(input)).toEqual(input);
    });

    it.each([
        ["no answers", { attemptId: "a-1" }],
        ["two answers to one question", { attemptId: "a-1", answers: [...ANSWERS, ANSWERS[0]] }],
        ["a blank question id", { attemptId: "a-1", answers: [{ questionId: " ", optionIds: ["A"] }] }],
        ["a non-string option id", { attemptId: "a-1", answers: [{ questionId: "q1", optionIds: [1] }] }],
        ["no attempt id", { answers: ANSWERS }],
    ])("rejects %s", (_case, input) => {
        expect(submitAttemptInputSchema.safeParse(input).success).toBe(false);
    });
});
