import { readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const FIXTURES_DIR = new URL("../../fixtures/house-rules/", import.meta.url);

describe("house-rules fixtures", () => {
    it("holds the two sample buildings", async () => {
        const files = await readdir(FIXTURES_DIR);

        expect(files.toSorted()).toEqual(["house-rules-harbor-lofts.md", "house-rules-pine-court.md"]);
    });
});
