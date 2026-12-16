import { DomainError } from "./errors/domain-error.ts";
import { Question } from "./question.ts";

export type WeightedScore = {
    readonly weight: number;
    readonly score: number;
};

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

    static fromWeightedScores(weightedScores: readonly WeightedScore[]): FinalScore {
        FinalScore.assertSomeScore(weightedScores);
        const weightedSum = weightedScores.reduce((sum, { weight, score }) => sum + weight * score, 0);
        const weightsSum = weightedScores.reduce((sum, { weight }) => sum + weight, 0);
        return new FinalScore(weightedSum / weightsSum);
    }

    private static assertSomeScore(weightedScores: readonly WeightedScore[]): void {
        if (weightedScores.length === 0) {
            throw new DomainError("A final score needs at least one question score");
        }
    }

    private static roundToTwoDecimals(value: number): number {
        return Math.round(value * FinalScore.ROUNDING_FACTOR) / FinalScore.ROUNDING_FACTOR;
    }
}
