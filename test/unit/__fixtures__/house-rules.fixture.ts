import { HouseRules } from "../../../src/domain/house-rules.ts";

const SAMPLE_RULES = [
    "- Check-in opens at **4:00 PM**.",
    "- Quiet hours are **10:00 PM to 8:00 AM** every day.",
    "- A spot must be booked in advance and costs",
    "  **$18 per night**.",
    "- A **$250 security deposit** is held on your card at check-in.",
    "- Smoking and vaping are not allowed anywhere in the building, including balconies.",
    "- Glass and cardboard go to the blue bins on level B1, never in the chute.",
];

export const buildHouseRules = (extraLines: readonly string[] = []) =>
    new HouseRules({
        sourceUrl: "https://example.test/rules.md",
        content: [...SAMPLE_RULES, ...extraLines].join("\n"),
    });

export const HOUSE_RULES = buildHouseRules();
