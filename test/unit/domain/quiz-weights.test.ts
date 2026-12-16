import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/domain-error.ts";
import { QuizWeights } from "../../../src/domain/quiz-weights.ts";

const WEIGHTS_FOR_FIVE = [1, 1.1, 1.21, 1.331, 1.4641];
const WEIGHTS_FOR_EIGHT = [...WEIGHTS_FOR_FIVE, 1.61051, 1.771561, 1.9487171];

const expectCloseTo = (actual: readonly number[], expected: readonly number[]) => {
    expect(actual).toHaveLength(expected.length);
    actual.forEach((weight, index) => expect(weight).toBeCloseTo(expected[index] ?? Number.NaN));
};

describe("QuizWeights", () => {
    it("grows 10% per question for 5 questions", () => {
        expectCloseTo(QuizWeights.forQuestionCount(5), WEIGHTS_FOR_FIVE);
    });

    it("grows 10% per question for 8 questions", () => {
        expectCloseTo(QuizWeights.forQuestionCount(8), WEIGHTS_FOR_EIGHT);
    });

    it("starts at exactly 1", () => {
        expect(QuizWeights.forQuestionCount(6)[0]).toBe(1);
    });

    it("gives the weight of one question by its index", () => {
        expect(QuizWeights.weightAt(2)).toBeCloseTo(1.21);
    });

    it.each([4, 9, 0, -1, 5.5])("rejects %s questions", (count) => {
        expect(() => QuizWeights.forQuestionCount(count)).toThrow(DomainError);
    });
});
