import { NoCommonMistakesError } from "./errors/no-common-mistakes-error.ts";
import { NotEnoughFirstAttemptsError } from "./errors/not-enough-first-attempts-error.ts";
import { FinalScore } from "./final-score.ts";

export type RuleMissStats = {
    readonly text: string;
    readonly sourceQuote: string;
    readonly firstAttempts: number;
    readonly missedCount: number;
    readonly mostPickedWrongOption: { readonly text: string } | null;
};

export type MissedRule = {
    readonly text: string;
    readonly sourceQuote: string;
    readonly missedPercentage: number;
    readonly mostPickedWrongOption: string | null;
};

export class PastMistakes {
    static readonly MIN_FIRST_ATTEMPTS = 5;
    static readonly MIN_MISSED_PERCENTAGE = 30;
    static readonly MAX_RULES_TO_REINFORCE = 5;

    constructor(
        private readonly firstAttempts: number,
        private readonly missedRules: readonly MissedRule[],
    ) {}

    static create(stats: readonly RuleMissStats[]): PastMistakes {
        const firstAttempts = Math.max(0, ...stats.map((rule) => rule.firstAttempts));
        return new PastMistakes(
            firstAttempts,
            stats.map((rule) => PastMistakes.toMissedRule(rule)),
        );
    }

    private static toMissedRule({
        text,
        sourceQuote,
        missedCount,
        firstAttempts,
        mostPickedWrongOption,
    }: RuleMissStats) {
        return {
            text,
            sourceQuote,
            missedPercentage: PastMistakes.toPercentage(missedCount, firstAttempts),
            mostPickedWrongOption: mostPickedWrongOption?.text ?? null,
        };
    }

    private static toPercentage(part: number, whole: number): number {
        const exact = (part / whole) * FinalScore.FULL_PERCENTAGE;
        return Math.round(exact * FinalScore.ROUNDING_FACTOR) / FinalScore.ROUNDING_FACTOR;
    }

    rulesToReinforce(): readonly MissedRule[] {
        if (!this.hasEnoughFirstAttempts()) {
            throw new NotEnoughFirstAttemptsError(this.firstAttempts, PastMistakes.MIN_FIRST_ATTEMPTS);
        }
        const commonMistakes = this.missedRules.filter((rule) => this.isMissedByEnoughGuests(rule));
        if (commonMistakes.length === 0) throw new NoCommonMistakesError(PastMistakes.MIN_MISSED_PERCENTAGE);
        return this.keepTopRules(commonMistakes.toSorted((first, second) => this.mostMissedFirst(first, second)));
    }

    private hasEnoughFirstAttempts(): boolean {
        return this.firstAttempts >= PastMistakes.MIN_FIRST_ATTEMPTS;
    }

    private isMissedByEnoughGuests({ missedPercentage }: MissedRule): boolean {
        return missedPercentage >= PastMistakes.MIN_MISSED_PERCENTAGE;
    }

    private mostMissedFirst(first: MissedRule, second: MissedRule): number {
        return second.missedPercentage - first.missedPercentage;
    }

    private keepTopRules(rules: readonly MissedRule[]): readonly MissedRule[] {
        return rules.slice(0, PastMistakes.MAX_RULES_TO_REINFORCE);
    }
}
