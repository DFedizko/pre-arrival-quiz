import { describe, expect, it } from "vitest";
import { pastMistakesInputSchema } from "../../../../src/application/schemas/generate-quiz-from-past-mistakes-input-schema.ts";

describe("pastMistakesInputSchema", () => {
    it("accepts a building id and trims it", () => {
        expect(pastMistakesInputSchema.parse({ buildingId: " harbor-lofts " })).toEqual({ buildingId: "harbor-lofts" });
    });

    it.each([{}, { buildingId: "" }, { buildingId: "   " }, { buildingId: 7 }, null])("rejects %j", (input) => {
        expect(pastMistakesInputSchema.safeParse(input).success).toBe(false);
    });
});
