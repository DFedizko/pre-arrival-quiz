import type { HouseRules } from "./house-rules.ts";

export const GROUNDING = {
    GROUNDED: "grounded",
    QUOTE_TOO_SHORT: "quote-too-short",
    QUOTE_NOT_FOUND: "quote-not-found",
} as const;

export type Grounding = (typeof GROUNDING)[keyof typeof GROUNDING];

export type GroundingFailure = Exclude<Grounding, typeof GROUNDING.GROUNDED>;

export class GroundingCheck {
    static readonly MIN_QUOTE_LENGTH = 20;
    static readonly MARKDOWN_EMPHASIS = /[*_`]/g;
    static readonly WHITESPACE_RUN = /\s+/g;
    static readonly SINGLE_SPACE = " ";
    static readonly NOTHING = "";

    private readonly normalizedRules: string;

    constructor(houseRules: HouseRules) {
        this.normalizedRules = GroundingCheck.normalize(houseRules.content);
    }

    check(sourceQuote: string): Grounding {
        const quote = GroundingCheck.normalize(sourceQuote);
        if (quote.length < GroundingCheck.MIN_QUOTE_LENGTH) return GROUNDING.QUOTE_TOO_SHORT;
        if (!this.normalizedRules.includes(quote)) return GROUNDING.QUOTE_NOT_FOUND;
        return GROUNDING.GROUNDED;
    }

    private static normalize(text: string): string {
        return text
            .replace(GroundingCheck.MARKDOWN_EMPHASIS, GroundingCheck.NOTHING)
            .replace(GroundingCheck.WHITESPACE_RUN, GroundingCheck.SINGLE_SPACE)
            .trim()
            .toLowerCase();
    }
}
