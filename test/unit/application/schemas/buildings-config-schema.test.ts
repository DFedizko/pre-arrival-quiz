import { describe, expect, it } from "vitest";
import { buildingsConfigSchema } from "../../../../src/application/schemas/buildings-config-schema.ts";

const HARBOR_LOFTS = { id: "harbor-lofts", name: "Harbor Lofts", houseRulesUrl: "https://example.test/harbor.md" };

const PINE_COURT = { id: "pine-court", name: "Pine Court Residences", houseRulesUrl: "https://example.test/pine.md" };

const parse = (buildings: unknown) => buildingsConfigSchema.safeParse(buildings);

describe("buildingsConfigSchema", () => {
    it("accepts a list of buildings with id, name and house-rules URL", () => {
        expect(parse([HARBOR_LOFTS, PINE_COURT])).toEqual({ success: true, data: [HARBOR_LOFTS, PINE_COURT] });
    });

    it.each(["id", "name", "houseRulesUrl"])("rejects a building without %s", (field) => {
        expect(parse([{ ...HARBOR_LOFTS, [field]: undefined }]).success).toBe(false);
    });

    it.each([
        ["a blank id", { id: "  " }],
        ["a blank name", { name: "" }],
        ["a house-rules URL that is not a URL", { houseRulesUrl: "house-rules.md" }],
        ["a house-rules URL that is not HTTP", { houseRulesUrl: "file:///etc/house-rules.md" }],
    ])("rejects a building with %s", (_case, changes) => {
        expect(parse([{ ...HARBOR_LOFTS, ...changes }]).success).toBe(false);
    });

    it("rejects two buildings with the same id", () => {
        expect(parse([HARBOR_LOFTS, { ...PINE_COURT, id: HARBOR_LOFTS.id }]).success).toBe(false);
    });

    it("rejects an empty list", () => {
        expect(parse([]).success).toBe(false);
    });
});
