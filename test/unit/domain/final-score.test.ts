import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/errors/domain-error.ts";
import { FinalScore, type WeightedScore } from "../../../src/domain/final-score.ts";

const FIVE_WEIGHTS = [1, 1.1, 1.21, 1.331, 1.4641];

const weigh = (scores: readonly number[]): WeightedScore[] =>
    scores.map((score, index) => ({ weight: FIVE_WEIGHTS[index] ?? Number.NaN, score }));

const MIXED_SCORES = [4, 0, 2, 4, 0];
const WRONG_ANSWER_CONTRIBUTION = 0;
const MIXED_WEIGHTED_SUM = 4 * 1 + WRONG_ANSWER_CONTRIBUTION + 2 * 1.21 + 4 * 1.331 + WRONG_ANSWER_CONTRIBUTION;
const FIVE_WEIGHTS_SUM = 1 + 1.1 + 1.21 + 1.331 + 1.4641;
const MIXED_EXACT_VALUE = MIXED_WEIGHTED_SUM / FIVE_WEIGHTS_SUM;
const MIXED_ROUNDED_VALUE = 1.92;
const MIXED_ROUNDED_PERCENTAGE = 48.09;

describe("FinalScore", () => {
    it("is the weighted average of the question scores, checked by hand", () => {
        expect(MIXED_WEIGHTED_SUM).toBeCloseTo(11.744);
        expect(FIVE_WEIGHTS_SUM).toBeCloseTo(6.1051);
        expect(MIXED_EXACT_VALUE).toBeCloseTo(1.9236, 4);

        const finalScore = FinalScore.fromWeightedScores(weigh(MIXED_SCORES));

        expect(finalScore.value).toBe(MIXED_ROUNDED_VALUE);
        expect(finalScore.percentage).toBe(MIXED_ROUNDED_PERCENTAGE);
    });

    it("weighs a heavier question more than a lighter one", () => {
        const firstRight = FinalScore.fromWeightedScores(weigh([4, 0, 0, 0, 0]));
        const lastRight = FinalScore.fromWeightedScores(weigh([0, 0, 0, 0, 4]));
        expect(lastRight.value).toBeGreaterThan(firstRight.value);
    });

    it("is 4 and 100% when every answer is correct", () => {
        const finalScore = FinalScore.fromWeightedScores(weigh([4, 4, 4, 4, 4]));
        expect(finalScore.value).toBe(4);
        expect(finalScore.percentage).toBe(100);
    });

    it("is 0 and 0% when every answer is wrong", () => {
        const finalScore = FinalScore.fromWeightedScores(weigh([0, 0, 0, 0, 0]));
        expect(finalScore.value).toBe(0);
        expect(finalScore.percentage).toBe(0);
    });

    it("rounds to 2 decimals only at the end", () => {
        const finalScore = FinalScore.fromWeightedScores(weigh([4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3]));
        expect(finalScore.value).toBe(1.33);
        expect(finalScore.percentage).toBe(33.33);
    });

    it("keeps floating-point weights close to the exact average", () => {
        const finalScore = FinalScore.fromWeightedScores(weigh([2, 2, 2, 2, 2]));
        expect(finalScore.value).toBeCloseTo(2);
        expect(finalScore.percentage).toBeCloseTo(50);
    });

    it("rejects an empty list of scores", () => {
        expect(() => FinalScore.fromWeightedScores([])).toThrow(DomainError);
    });
});
