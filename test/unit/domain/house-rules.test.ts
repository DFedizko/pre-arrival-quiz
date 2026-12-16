import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/domain-error.ts";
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
});
