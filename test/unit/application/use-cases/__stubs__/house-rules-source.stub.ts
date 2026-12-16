import type { HouseRulesSource } from "../../../../../src/application/ports/house-rules-source.ts";
import type { HouseRules } from "../../../../../src/domain/house-rules.ts";

export class StubHouseRulesSource implements HouseRulesSource {
    answer: HouseRules | Error;
    readonly fetchedUrls: string[] = [];

    constructor(answer: HouseRules | Error) {
        this.answer = answer;
    }

    async fetch(url: string): Promise<HouseRules> {
        this.fetchedUrls.push(url);
        if (this.answer instanceof Error) throw this.answer;
        return this.answer;
    }
}
