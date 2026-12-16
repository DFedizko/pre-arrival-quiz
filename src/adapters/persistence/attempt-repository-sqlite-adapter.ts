import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { AttemptAlreadySubmittedError } from "../../application/errors/attempt-already-submitted-error.ts";
import type { AttemptRepository } from "../../application/ports/attempt-repository.ts";
import { Attempt, type AttemptAnswer, type AttemptResult, type SubmittedAttempt } from "../../domain/attempt.ts";
import type { QuizReference } from "../../domain/quiz.ts";
import { QuizRepositorySqliteAdapter } from "./quiz-repository-sqlite-adapter.ts";

type AttemptRow = {
    readonly id: string;
    readonly buildingId: string;
    readonly version: number;
    readonly guestReference: string;
    readonly number: number;
    readonly startedAt: string;
    readonly submittedAt: string | null;
    readonly score: number | null;
    readonly percentage: number | null;
};

type AnswerRow = Omit<AttemptAnswer, "optionIds">;

type SelectionRow = {
    readonly questionId: string;
    readonly optionId: string;
};

export class AttemptRepositorySqliteAdapter implements AttemptRepository {
    static readonly SELECT_ATTEMPT = `SELECT attempts.id, building_id AS buildingId, version,
            guest_reference AS guestReference, attempt_number AS number, started_at AS startedAt,
            submitted_at AS submittedAt, final_score AS score, final_percentage AS percentage
        FROM attempts JOIN quizzes ON quizzes.id = attempts.quiz_id`;

    private readonly database: DatabaseSync;

    constructor(path = QuizRepositorySqliteAdapter.DEFAULT_PATH) {
        mkdirSync(dirname(path), { recursive: true });
        this.database = new DatabaseSync(path, { enableForeignKeyConstraints: true });
        this.database.exec(readFileSync(QuizRepositorySqliteAdapter.SCHEMA_PATH, "utf8"));
    }

    async find(attemptId: string): Promise<Attempt | undefined> {
        const row = this.database
            .prepare(`${AttemptRepositorySqliteAdapter.SELECT_ATTEMPT} WHERE attempts.id = ?`)
            .get(attemptId) as AttemptRow | undefined;
        return row && this.toAttempt(row);
    }

    async findByGuest({ buildingId, version }: QuizReference, guestReference: string): Promise<readonly Attempt[]> {
        const rows = this.database
            .prepare(
                `${AttemptRepositorySqliteAdapter.SELECT_ATTEMPT}
                WHERE building_id = ? AND version = ? AND guest_reference = ? ORDER BY attempt_number`,
            )
            .all(buildingId, version, guestReference) as unknown as AttemptRow[];
        return rows.map((row) => this.toAttempt(row));
    }

    async save(attempt: Attempt): Promise<void> {
        this.database.exec("BEGIN");
        try {
            if (!this.isStored(attempt.id)) this.insertAttempt(attempt);
            if (attempt.isSubmitted()) this.insertResult(attempt);
            this.database.exec("COMMIT");
        } catch (error) {
            this.database.exec("ROLLBACK");
            throw error;
        }
    }

    close(): void {
        this.database.close();
    }

    private toAttempt(row: AttemptRow): Attempt {
        const questionIds = this.database
            .prepare("SELECT question_id AS id FROM attempt_questions WHERE attempt_id = ? ORDER BY position")
            .all(row.id)
            .map(({ id }) => String(id));
        const quiz = { buildingId: row.buildingId, version: row.version };
        const startedAt = new Date(row.startedAt);
        return new Attempt(row.id, row.guestReference, quiz, row.number, questionIds, startedAt, this.toResult(row));
    }

    private toResult({ id, submittedAt, score, percentage }: AttemptRow): AttemptResult | undefined {
        if (submittedAt === null || score === null || percentage === null) return undefined;
        const selections = this.database
            .prepare(
                `SELECT question_id AS questionId, option_id AS optionId
                FROM answer_selections WHERE attempt_id = ? ORDER BY rowid`,
            )
            .all(id) as unknown as SelectionRow[];
        const answers = this.database
            .prepare(
                `SELECT answers.question_id AS questionId, points FROM answers
                JOIN attempt_questions USING (attempt_id, question_id)
                WHERE attempt_id = ? ORDER BY position`,
            )
            .all(id) as unknown as AnswerRow[];
        return {
            answers: answers.map(({ questionId, points }) => ({
                questionId,
                optionIds: selections.filter((row) => row.questionId === questionId).map(({ optionId }) => optionId),
                points,
            })),
            score,
            percentage,
            submittedAt: new Date(submittedAt),
        };
    }

    private isStored(attemptId: string): boolean {
        return this.database.prepare("SELECT 1 FROM attempts WHERE id = ?").get(attemptId) !== undefined;
    }

    private insertAttempt(attempt: Attempt): void {
        this.database
            .prepare(
                `INSERT INTO attempts (id, quiz_id, guest_reference, attempt_number, started_at)
                VALUES (?, (SELECT id FROM quizzes WHERE building_id = ? AND version = ?), ?, ?, ?)`,
            )
            .run(
                attempt.id,
                attempt.quiz.buildingId,
                attempt.quiz.version,
                attempt.guestReference,
                attempt.number,
                attempt.startedAt.toISOString(),
            );
        const insertQuestion = this.database.prepare(
            "INSERT INTO attempt_questions (attempt_id, question_id, position) VALUES (?, ?, ?)",
        );
        attempt.questionIds.forEach((questionId, position) => insertQuestion.run(attempt.id, questionId, position));
    }

    private insertResult({ id, result }: SubmittedAttempt): void {
        const { changes } = this.database
            .prepare(
                `UPDATE attempts SET submitted_at = ?, final_score = ?, final_percentage = ?
                WHERE id = ? AND submitted_at IS NULL`,
            )
            .run(result.submittedAt.toISOString(), result.score, result.percentage, id);
        if (changes === 0) throw new AttemptAlreadySubmittedError(id);
        result.answers.forEach((answer) => this.insertAnswer(id, answer));
    }

    private insertAnswer(attemptId: string, { questionId, optionIds, points }: AttemptAnswer): void {
        this.database
            .prepare("INSERT INTO answers (attempt_id, question_id, points) VALUES (?, ?, ?)")
            .run(attemptId, questionId, points);
        const insertSelection = this.database.prepare(
            "INSERT INTO answer_selections (attempt_id, question_id, option_id) VALUES (?, ?, ?)",
        );
        optionIds.forEach((optionId) => insertSelection.run(attemptId, questionId, optionId));
    }
}
