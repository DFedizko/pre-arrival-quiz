import { describe, expect, it } from "vitest";
import { HouseRulesUnavailableError } from "../../src/application/errors/house-rules-unavailable-error.ts";
import { FixtureHouseRulesSource } from "../__fakes__/fixture-house-rules-source.fake.ts";
import { FIXTURE_FILES, hashFixture } from "../__fixtures__/house-rules-files.fixture.ts";

const GIST_BASE = "https://gist.githubusercontent.com/DFedizko/296f2281c7063ee398ab667e6c1b46b0/raw/";

describe("FixtureHouseRulesSource", () => {
    const source = new FixtureHouseRulesSource();

    it.each(FIXTURE_FILES)("serves %s from disk for its published URL", async (file) => {
        const url = `${GIST_BASE}${file}`;

        const rules = await source.fetch(url);

        expect(rules.sourceUrl).toBe(url);
        expect(rules.contentHash).toBe(await hashFixture(file));
    });

    it("serves a fixture for any URL ending with its file name", async () => {
        const rules = await source.fetch("http://localhost/house-rules-pine-court.md");

        expect(rules.contentHash).toBe(await hashFixture("house-rules-pine-court.md"));
    });

    it("rejects an unknown URL", async () => {
        await expect(source.fetch("https://example.test/unknown.md")).rejects.toThrow(HouseRulesUnavailableError);
    });
});
