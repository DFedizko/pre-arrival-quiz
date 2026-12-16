import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { MostMissedReportQuery, QuestionMissStats } from "../../application/ports/most-missed-report-query.ts";
import { Attempt } from "../../domain/attempt.ts";
import { Question } from "../../domain/question.ts";
import type { QuizReference } from "../../domain/quiz.ts";
import { QuizRepositorySqliteAdapter } from "./quiz-repository-sqlite-adapter.ts";

type StatsRow = Omit<QuestionMissStats, "mostPickedWrongOption"> & {
    readonly wrongOptionId: string | null;
    readonly wrongOptionText: string | null;
    readonly wrongOptionCount: number | null;
};

export class MostMissedReportSqliteAdapter implements MostMissedReportQuery {
    static readonly COUNT_FIRST_ATTEMPTS = `
        WITH first_answers AS (
            SELECT answers.attempt_id, attempts.quiz_id, answers.question_id, answers.points
            FROM answers
            JOIN attempts ON attempts.id = answers.attempt_id
            JOIN quizzes ON quizzes.id = attempts.quiz_id
            WHERE quizzes.building_id = :buildingId AND quizzes.version = :version
                AND attempts.attempt_number = :firstNumber AND attempts.submitted_at IS NOT NULL
        ),
        option_picks AS (
            SELECT options.question_id, options.option_id, options.text, options.is_correct,
                COUNT(answer_selections.option_id) AS picks
            FROM question_options AS options
            JOIN first_answers
                ON first_answers.quiz_id = options.quiz_id AND first_answers.question_id = options.question_id
            LEFT JOIN answer_selections
                ON answer_selections.attempt_id = first_answers.attempt_id
                AND answer_selections.question_id = options.question_id
                AND answer_selections.option_id = options.option_id
            GROUP BY options.question_id, options.option_id
        ),
        top_wrong_options AS (
            SELECT question_id, option_id, text, picks,
                ROW_NUMBER() OVER (PARTITION BY question_id ORDER BY picks DESC, option_id) AS rank
            FROM option_picks WHERE is_correct = 0 AND picks > 0
        ),
        right_picks AS (
            SELECT question_id, MAX(picks) AS picks FROM option_picks WHERE is_correct = 1 GROUP BY question_id
        )
        SELECT questions.id, questions.text, questions.source_quote AS sourceQuote, questions.risk,
            COUNT(*) AS firstAttempts, SUM(first_answers.points < :maxPoints) AS missedCount,
            top_wrong_options.option_id AS wrongOptionId, top_wrong_options.text AS wrongOptionText,
            top_wrong_options.picks AS wrongOptionCount, right_picks.picks AS mostPickedRightCount
        FROM questions
        JOIN first_answers ON first_answers.quiz_id = questions.quiz_id AND first_answers.question_id = questions.id
        LEFT JOIN top_wrong_options ON top_wrong_options.question_id = questions.id AND top_wrong_options.rank = 1
        JOIN right_picks ON right_picks.question_id = questions.id
        GROUP BY questions.quiz_id, questions.id
        ORDER BY CAST(missedCount AS REAL) / firstAttempts DESC, questions.position DESC`;

    private readonly database: DatabaseSync;

    constructor(path = QuizRepositorySqliteAdapter.DEFAULT_PATH) {
        mkdirSync(dirname(path), { recursive: true });
        this.database = new DatabaseSync(path, { enableForeignKeyConstraints: true });
        this.database.exec(readFileSync(QuizRepositorySqliteAdapter.SCHEMA_PATH, "utf8"));
    }

    async countFirstAttempts({ buildingId, version }: QuizReference): Promise<readonly QuestionMissStats[]> {
        const rows = this.database.prepare(MostMissedReportSqliteAdapter.COUNT_FIRST_ATTEMPTS).all({
            buildingId,
            version,
            firstNumber: Attempt.FIRST_NUMBER,
            maxPoints: Question.MAX_POINTS,
        }) as unknown as StatsRow[];
        return rows.map((row) => this.toStats(row));
    }

    close(): void {
        this.database.close();
    }

    private toStats({ wrongOptionId, wrongOptionText, wrongOptionCount, ...stats }: StatsRow): QuestionMissStats {
        const hasWrongOption = wrongOptionId !== null && wrongOptionText !== null && wrongOptionCount !== null;
        return {
            ...stats,
            mostPickedWrongOption: hasWrongOption
                ? { id: wrongOptionId, text: wrongOptionText, count: wrongOptionCount }
                : null,
        };
    }
}
