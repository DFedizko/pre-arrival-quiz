import type { HouseRulesSource } from "../../src/application/ports/house-rules-source.ts";
import {
    HouseRulesUnavailableError,
    UNAVAILABLE_REASONS,
} from "../../src/application/ports/house-rules-unavailable-error.ts";
import { HouseRules } from "../../src/domain/house-rules.ts";
import { FIXTURE_FILES, readFixture } from "./house-rules-fixtures.ts";

export class FixtureHouseRulesSource implements HouseRulesSource {
    async fetch(url: string): Promise<HouseRules> {
        const file = FIXTURE_FILES.find((name) => URL.parse(url)?.pathname.endsWith(`/${name}`));
        if (!file) throw new HouseRulesUnavailableError(UNAVAILABLE_REASONS.notFound, url);
        const content = (await readFixture(file)).toString("utf8");
        return new HouseRules({ content, sourceUrl: url });
    }
}
