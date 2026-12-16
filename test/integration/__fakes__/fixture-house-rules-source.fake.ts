import type { HouseRulesSource } from "../../../src/application/ports/house-rules-source.ts";
import { HouseRulesUnavailableError } from "../../../src/application/errors/house-rules-unavailable-error.ts";
import { HouseRules } from "../../../src/domain/house-rules.ts";
import { FIXTURE_FILES, readFixture } from "../__fixtures__/house-rules.fixture.ts";

export class FixtureHouseRulesSource implements HouseRulesSource {
    async fetch(url: string): Promise<HouseRules> {
        const file = FIXTURE_FILES.find((name) => URL.parse(url)?.pathname.endsWith(`/${name}`));
        if (!file) throw new HouseRulesUnavailableError("no fixture for this URL", url);
        const content = (await readFixture(file)).toString("utf8");
        return new HouseRules({ content, sourceUrl: url });
    }
}
