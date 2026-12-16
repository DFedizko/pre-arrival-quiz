import { DomainError } from "./domain-error.ts";
import { Question } from "./question.ts";
import { QuizWeights } from "./quiz-weights.ts";

export class FinalScore {
    static readonly FULL_PERCENTAGE = 100;
    static readonly ROUNDING_FACTOR = 100;

    readonly value: number;
    readonly percentage: number;

    private constructor(exactValue: number) {
        this.value = FinalScore.roundToTwoDecimals(exactValue);
        this.percentage = FinalScore.roundToTwoDecimals(
            (exactValue / Question.MAX_POINTS) * FinalScore.FULL_PERCENTAGE,
        );
    }

    static fromQuestionScores(questionScores: readonly number[], questionCount: number): FinalScore {
        const weights = QuizWeights.forQuestionCount(questionCount);
        FinalScore.assertOneScorePerWeight(questionScores, weights);
        const weightedSum = questionScores.reduce(FinalScore.addWeightedScore, 0);
        const weightsSum = weights.reduce((sum, weight) => sum + weight, 0);
        return new FinalScore(weightedSum / weightsSum);
    }

    private static assertOneScorePerWeight(questionScores: readonly number[], weights: readonly number[]): void {
        if (questionScores.length !== weights.length) {
            throw new DomainError(`Expected ${weights.length} question scores, got ${questionScores.length}`);
        }
    }

    private static addWeightedScore(this: void, sum: number, score: number, index: number): number {
        return sum + QuizWeights.weightAt(index) * score;
    }

    private static roundToTwoDecimals(value: number): number {
        return Math.round(value * FinalScore.ROUNDING_FACTOR) / FinalScore.ROUNDING_FACTOR;
    }
}
