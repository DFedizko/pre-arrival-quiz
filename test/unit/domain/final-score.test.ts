import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/domain-error.ts";
import { FinalScore } from "../../../src/domain/final-score.ts";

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

        const finalScore = FinalScore.fromQuestionScores(MIXED_SCORES, MIXED_SCORES.length);

        expect(finalScore.value).toBe(MIXED_ROUNDED_VALUE);
        expect(finalScore.percentage).toBe(MIXED_ROUNDED_PERCENTAGE);
    });

    it("weighs later questions more than earlier ones", () => {
        const firstRight = FinalScore.fromQuestionScores([4, 0, 0, 0, 0], 5);
        const lastRight = FinalScore.fromQuestionScores([0, 0, 0, 0, 4], 5);
        expect(lastRight.value).toBeGreaterThan(firstRight.value);
    });

    it("is 4 and 100% when every answer is correct", () => {
        const finalScore = FinalScore.fromQuestionScores([4, 4, 4, 4, 4, 4, 4, 4], 8);
        expect(finalScore.value).toBe(4);
        expect(finalScore.percentage).toBe(100);
    });

    it("is 0 and 0% when every answer is wrong", () => {
        const finalScore = FinalScore.fromQuestionScores([0, 0, 0, 0, 0, 0], 6);
        expect(finalScore.value).toBe(0);
        expect(finalScore.percentage).toBe(0);
    });

    it("rounds to 2 decimals only at the end", () => {
        const scores = [4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3];
        const finalScore = FinalScore.fromQuestionScores(scores, scores.length);
        expect(finalScore.value).toBe(1.33);
        expect(finalScore.percentage).toBe(33.33);
    });

    it("keeps floating-point weights close to the exact average", () => {
        const scores = [2, 2, 2, 2, 2, 2, 2];
        const finalScore = FinalScore.fromQuestionScores(scores, scores.length);
        expect(finalScore.value).toBeCloseTo(2);
        expect(finalScore.percentage).toBeCloseTo(50);
    });

    it("rejects fewer scores than questions", () => {
        expect(() => FinalScore.fromQuestionScores([4, 4, 4, 4], 5)).toThrow(DomainError);
    });

    it("rejects more scores than questions", () => {
        expect(() => FinalScore.fromQuestionScores([4, 4, 4, 4, 4, 4], 5)).toThrow(DomainError);
    });

    it("rejects a question count outside 5 to 8", () => {
        expect(() => FinalScore.fromQuestionScores([4, 4, 4, 4], 4)).toThrow(DomainError);
    });
});
