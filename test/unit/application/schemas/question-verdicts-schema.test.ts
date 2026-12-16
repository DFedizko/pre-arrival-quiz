import { describe, expect, it } from "vitest";
import { questionVerdictsSchema } from "../../../../src/application/schemas/question-verdicts-schema.ts";

const VERDICT = { index: 0, supported: false, reason: "Option B is also allowed by the rules" };

const parse = (verdicts: unknown) => questionVerdictsSchema.safeParse({ verdicts });

describe("questionVerdictsSchema", () => {
    it("accepts one verdict per question with index, supported and reason", () => {
        expect(parse([VERDICT, { index: 1, supported: true, reason: "" }]).success).toBe(true);
    });

    it.each([null, {}, '{"verdicts": ['])("rejects output that is not a list of verdicts: %j", (output) => {
        expect(questionVerdictsSchema.safeParse(output).success).toBe(false);
    });

    it.each(["index", "supported", "reason"])("rejects a verdict without %s", (field) => {
        expect(parse([{ ...VERDICT, [field]: undefined }]).success).toBe(false);
    });

    it.each([
        ["a negative index", { index: -1 }],
        ["a fractional index", { index: 0.5 }],
        ["a supported flag that is not a boolean", { supported: "yes" }],
    ])("rejects a verdict with %s", (_case, changes) => {
        expect(parse([{ ...VERDICT, ...changes }]).success).toBe(false);
    });
});
