import { describe, expect, it } from "vitest";
import { generateQuizInputSchema } from "../../../../src/application/schemas/generate-quiz-input-schema.ts";

describe("generateQuizInputSchema", () => {
    it("accepts a building id and trims it", () => {
        expect(generateQuizInputSchema.parse({ buildingId: " pine-court " })).toEqual({ buildingId: "pine-court" });
    });

    it.each([{}, { buildingId: "" }, { buildingId: "   " }, { buildingId: 7 }, null])("rejects %j", (input) => {
        expect(generateQuizInputSchema.safeParse(input).success).toBe(false);
    });
});
