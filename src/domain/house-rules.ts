import { createHash } from "node:crypto";
import { DomainError } from "./errors/domain-error.ts";

export type HouseRulesProps = {
    readonly content: string;
    readonly sourceUrl: string;
};

export class HouseRules {
    static readonly HASH_ALGORITHM = "sha256";
    static readonly HASH_ENCODING = "hex";
    static readonly MIN_QUOTE_LENGTH = 20;
    static readonly MARKDOWN_EMPHASIS = /[*_`]/g;
    static readonly WHITESPACE_RUN = /\s+/g;

    readonly content: string;
    readonly sourceUrl: string;
    readonly contentHash: string;

    constructor(props: HouseRulesProps) {
        this.content = props.content;
        this.sourceUrl = props.sourceUrl;
        this.assertNotBlank();
        this.contentHash = this.hashContent();
    }

    supports(quote: string): boolean {
        const normalizedQuote = HouseRules.normalize(quote);
        return (
            normalizedQuote.length >= HouseRules.MIN_QUOTE_LENGTH &&
            HouseRules.normalize(this.content).includes(normalizedQuote)
        );
    }

    static quotesOverlap(first: string, second: string): boolean {
        const [shorter, longer] = [HouseRules.normalize(first), HouseRules.normalize(second)].toSorted(
            (one, other) => one.length - other.length,
        );
        return shorter.length >= HouseRules.MIN_QUOTE_LENGTH && longer.includes(shorter);
    }

    private static normalize(text: string): string {
        return text
            .replaceAll(HouseRules.MARKDOWN_EMPHASIS, "")
            .replaceAll(HouseRules.WHITESPACE_RUN, " ")
            .trim()
            .toLowerCase();
    }

    private assertNotBlank(): void {
        if (this.content.trim().length === 0) {
            throw new DomainError("House rules content must not be empty");
        }
    }

    private hashContent(): string {
        return createHash(HouseRules.HASH_ALGORITHM).update(this.content).digest(HouseRules.HASH_ENCODING);
    }
}
