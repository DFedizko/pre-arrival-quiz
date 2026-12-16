import type { HouseRules } from "../../domain/house-rules.ts";

export interface HouseRulesSource {
    fetch(url: string): Promise<HouseRules>;
}
