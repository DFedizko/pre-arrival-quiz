import type {
    MostMissedReportQuery,
    QuestionMissStats,
} from "../../../../../src/application/ports/most-missed-report-query.ts";
import type { QuizReference } from "../../../../../src/domain/quiz.ts";

export class StubMostMissedReportQuery implements MostMissedReportQuery {
    readonly received: QuizReference[] = [];

    constructor(private readonly stats: readonly QuestionMissStats[]) {}

    async countFirstAttempts(quiz: QuizReference): Promise<readonly QuestionMissStats[]> {
        this.received.push(quiz);
        return this.stats;
    }
}
