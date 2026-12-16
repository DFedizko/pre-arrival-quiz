import { describe, expect, it } from "vitest";
import { GROUNDING, GroundingCheck } from "../../../src/domain/grounding-check.ts";
import { HouseRules } from "../../../src/domain/house-rules.ts";

const CONTENT = [
    "# Sample rules",
    "",
    "- Check-in opens at **4:00 PM**. Early check-in is possible only if the front desk confirms it in writing the same",
    "  day; the unit may still be being cleaned.",
    "- Wi-Fi: network `Sample-Guest`, password in your _welcome message_.",
].join("\n");

const check = new GroundingCheck(new HouseRules({ content: CONTENT, sourceUrl: "https://example.test/rules.md" }));

describe("GroundingCheck", () => {
    it("grounds a quote copied verbatim", () => {
        expect(check.check("Check-in opens at **4:00 PM**.")).toBe(GROUNDING.GROUNDED);
    });

    it("ignores Markdown emphasis in the house rules", () => {
        expect(check.check("Check-in opens at 4:00 PM.")).toBe(GROUNDING.GROUNDED);
    });

    it("ignores Markdown emphasis in the quote", () => {
        expect(check.check("network *Sample-Guest*, password in your `welcome message`")).toBe(GROUNDING.GROUNDED);
    });

    it("ignores case", () => {
        expect(check.check("CHECK-IN OPENS AT 4:00 pm")).toBe(GROUNDING.GROUNDED);
    });

    it("collapses whitespace, including a line break inside a rule", () => {
        expect(check.check("  confirms it in writing   the same day;\tthe unit ")).toBe(GROUNDING.GROUNDED);
    });

    it("rejects a made-up quote", () => {
        expect(check.check("Check-in opens at 2:00 PM for every guest.")).toBe(GROUNDING.QUOTE_NOT_FOUND);
    });

    it("rejects a paraphrase", () => {
        expect(check.check("You can check in from 4:00 PM onwards.")).toBe(GROUNDING.QUOTE_NOT_FOUND);
    });

    it("rejects a quote shorter than the minimum, even when it is in the rules", () => {
        expect(check.check("**4:00 PM**")).toBe(GROUNDING.QUOTE_TOO_SHORT);
    });

    it("measures the minimum length after normalizing", () => {
        const padded = `  ${"a".repeat(GroundingCheck.MIN_QUOTE_LENGTH - 1)}**  `;
        expect(check.check(padded)).toBe(GROUNDING.QUOTE_TOO_SHORT);
    });

    it("accepts a quote of exactly the minimum length", () => {
        const quote = "Check-in opens at 4:00 PM".slice(0, GroundingCheck.MIN_QUOTE_LENGTH);
        expect(check.check(quote)).toBe(GROUNDING.GROUNDED);
    });
});
