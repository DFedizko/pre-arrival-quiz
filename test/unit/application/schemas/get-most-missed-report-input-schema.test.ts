import { describe, expect, it } from "vitest";
import { getMostMissedReportInputSchema } from "../../../../src/application/schemas/get-most-missed-report-input-schema.ts";

describe("getMostMissedReportInputSchema", () => {
    it("accepts a building id, trimmed", () => {
        const parsed = getMostMissedReportInputSchema.parse({ buildingId: " harbor-lofts " });

        expect(parsed).toEqual({ buildingId: "harbor-lofts" });
    });

    it("rejects a blank building id", () => {
        const result = getMostMissedReportInputSchema.safeParse({ buildingId: "  " });

        expect(result.success).toBe(false);
    });
});
