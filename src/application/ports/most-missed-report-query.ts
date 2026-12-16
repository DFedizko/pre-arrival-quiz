import type { QuestionRisk } from "../../domain/question-risk.ts";
import type { QuizReference } from "../../domain/quiz.ts";

export type OptionPicks = {
    readonly id: string;
    readonly text: string;
    readonly count: number;
};

export type QuestionMissStats = {
    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
    readonly risk: QuestionRisk;
    readonly firstAttempts: number;
    readonly missedCount: number;
    readonly mostPickedWrongOption: OptionPicks | null;
    readonly mostPickedRightCount: number;
};

export interface MostMissedReportQuery {
    countFirstAttempts(quiz: QuizReference): Promise<readonly QuestionMissStats[]>;
}
