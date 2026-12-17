import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/errors/domain-error.ts";
import { HouseRules } from "../../../src/domain/house-rules.ts";

const SOURCE_URL = "https://example.test/house-rules.md";
const CONTENT = "# House rules\n\nQuiet hours start at 22:00.\n";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

describe("HouseRules", () => {
    it("keeps its content and source URL", () => {
        const rules = new HouseRules({ content: CONTENT, sourceUrl: SOURCE_URL });

        expect(rules.content).toBe(CONTENT);
        expect(rules.sourceUrl).toBe(SOURCE_URL);
    });

    it("hashes its content with SHA-256 as hex", () => {
        const rules = new HouseRules({ content: CONTENT, sourceUrl: SOURCE_URL });

        expect(rules.contentHash).toBe(sha256(CONTENT));
        expect(rules.contentHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("gives the same hash for the same content from another URL", () => {
        const first = new HouseRules({ content: CONTENT, sourceUrl: SOURCE_URL });
        const second = new HouseRules({ content: CONTENT, sourceUrl: "https://other.test/rules.md" });

        expect(second.contentHash).toBe(first.contentHash);
    });

    it("gives a different hash for different content", () => {
        const first = new HouseRules({ content: CONTENT, sourceUrl: SOURCE_URL });
        const second = new HouseRules({ content: `${CONTENT}Pets are welcome.\n`, sourceUrl: SOURCE_URL });

        expect(second.contentHash).not.toBe(first.contentHash);
    });

    it.each(["", "   ", "\n\t \n"])("rejects empty content %j", (content) => {
        const create = () => new HouseRules({ content, sourceUrl: SOURCE_URL });

        expect(create).toThrow(DomainError);
    });

    describe("supports", () => {
        const rules = new HouseRules({
            sourceUrl: SOURCE_URL,
            content: [
                "- Check-in opens at **4:00 PM**. Early check-in is possible only if the front desk confirms it in",
                "  writing the same day.",
                "- Wi-Fi: network `Sample-Guest`, password in your _welcome message_.",
            ].join("\n"),
        });

        it.each([
            ["verbatim", "Check-in opens at **4:00 PM**."],
            ["without the emphasis of the rules", "Check-in opens at 4:00 PM."],
            ["with emphasis of its own", "network *Sample-Guest*, password in your `welcome message`"],
            ["in another case", "CHECK-IN OPENS AT 4:00 pm"],
            ["with other whitespace and a line break", "  confirms it in\nwriting   the same day "],
        ])("a quote %s", (_case, quote) => {
            expect(rules.supports(quote)).toBe(true);
        });

        it.each([
            ["a made-up quote", "Check-in opens at 2:00 PM for every guest."],
            ["a paraphrase", "You can check in from 4:00 PM onwards."],
            ["a quote too short to prove anything", "**4:00 PM**"],
        ])("not %s", (_case, quote) => {
            expect(rules.supports(quote)).toBe(false);
        });

        it("measures the minimum quote length after normalizing", () => {
            const quote = "Check-in opens at 4:00 PM";
            expect(rules.supports(`**${quote.slice(0, HouseRules.MIN_QUOTE_LENGTH)}** `)).toBe(true);
            expect(rules.supports(`**${quote.slice(0, HouseRules.MIN_QUOTE_LENGTH - 1)}** `)).toBe(false);
        });
    });

    describe("quotesOverlap", () => {
        it.each([
            ["the same quote", "Quiet hours are 10:00 PM to 8:00 AM.", "Quiet hours are 10:00 PM to 8:00 AM."],
            ["the same quote with other emphasis and case", "Quiet hours are **10:00 PM**", "quiet hours are 10:00 pm"],
            ["a quote inside the other", "Quiet hours are 10:00 PM to 8:00 AM every day.", "are 10:00 PM to 8:00 AM"],
            ["the other inside a quote", "are 10:00 PM to 8:00 AM", "Quiet hours are 10:00 PM to 8:00 AM."],
        ])("finds %s", (_case, first, second) => {
            expect(HouseRules.quotesOverlap(first, second)).toBe(true);
        });

        it("does not match a fragment too short to name a rule", () => {
            expect(HouseRules.quotesOverlap("8:00 AM", "Quiet hours are 10:00 PM to 8:00 AM.")).toBe(false);
        });

        it("does not match quotes about different rules", () => {
            expect(HouseRules.quotesOverlap("Check-in opens at 4:00 PM.", "Quiet hours are 10:00 PM to 8:00 AM.")).toBe(
                false,
            );
        });
    });
});
