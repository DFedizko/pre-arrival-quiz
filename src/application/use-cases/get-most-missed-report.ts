import { FinalScore } from "../../domain/final-score.ts";
import type { QuestionRisk } from "../../domain/question-risk.ts";
import type { QuizStrategy } from "../../domain/quiz-strategy.ts";
import type { BuildingCatalog } from "../ports/building-catalog.ts";
import type { MostMissedReportQuery, OptionPicks, QuestionMissStats } from "../ports/most-missed-report-query.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";

export type GetMostMissedReportInput = {
    readonly buildingId: string;
};

export type MostMissedQuestionOutput = {
    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
    readonly risk: QuestionRisk;
    readonly firstAttempts: number;
    readonly missedCount: number;
    readonly missedPercentage: number;
    readonly mostPickedWrongOption: OptionPicks | null;
    readonly wrongOptionBeatsRight: boolean;
};

export type GetMostMissedReportOutput = {
    readonly buildingId: string;
    readonly quizVersion: number | null;
    readonly quizStrategy: QuizStrategy | null;
    readonly questions: readonly MostMissedQuestionOutput[];
};

export class GetMostMissedReport {
    constructor(
        private readonly buildings: BuildingCatalog,
        private readonly quizzes: QuizRepository,
        private readonly report: MostMissedReportQuery,
    ) {}

    async execute({ buildingId }: GetMostMissedReportInput): Promise<GetMostMissedReportOutput> {
        await this.buildings.find(buildingId);
        const quiz = await this.quizzes.findLatest(buildingId);
        if (!quiz) return { buildingId, quizVersion: null, quizStrategy: null, questions: [] };
        const stats = await this.report.countFirstAttempts({ buildingId, version: quiz.version });
        return {
            buildingId,
            quizVersion: quiz.version,
            quizStrategy: quiz.strategy,
            questions: stats.map((row) => this.toOutput(row)),
        };
    }

    private toOutput({ mostPickedRightCount, ...stats }: QuestionMissStats): MostMissedQuestionOutput {
        return {
            ...stats,
            missedPercentage: this.toPercentage(stats.missedCount, stats.firstAttempts),
            wrongOptionBeatsRight: (stats.mostPickedWrongOption?.count ?? 0) > mostPickedRightCount,
        };
    }

    private toPercentage(part: number, whole: number): number {
        const exact = (part / whole) * FinalScore.FULL_PERCENTAGE;
        return Math.round(exact * FinalScore.ROUNDING_FACTOR) / FinalScore.ROUNDING_FACTOR;
    }
}
