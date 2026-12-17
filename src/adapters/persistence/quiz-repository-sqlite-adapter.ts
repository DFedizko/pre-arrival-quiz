import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { QuizVersionAlreadySavedError } from "../../application/errors/quiz-version-already-saved-error.ts";
import type { QuizRepository } from "../../application/ports/quiz-repository.ts";
import { Question, type QuestionOption } from "../../domain/question.ts";
import type { QuestionRisk } from "../../domain/question-risk.ts";
import { Quiz, type QuizReference } from "../../domain/quiz.ts";
import type { QuizStrategy } from "../../domain/quiz-strategy.ts";

type QuizRow = {
    readonly id: string;
    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly generatedBy: string;
    readonly judgedBy: string;
    readonly strategy: QuizStrategy;
};

type QuestionRow = {
    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
    readonly risk: QuestionRisk;
};

type OptionRow = QuestionOption & {
    readonly questionId: string;
    readonly isCorrect: number;
};

export class QuizRepositorySqliteAdapter implements QuizRepository {
    static readonly DEFAULT_PATH = fileURLToPath(new URL("../../../data/quiz.db", import.meta.url));
    static readonly SCHEMA_PATH = new URL("../../../src/adapters/persistence/schema.sql", import.meta.url);
    static readonly SQLITE_CONSTRAINT_UNIQUE = 2067;
    static readonly SELECT_QUIZ = `SELECT id, building_id AS buildingId, version, house_rules_hash AS houseRulesHash,
        generated_by AS generatedBy, judged_by AS judgedBy, strategy FROM quizzes`;

    private readonly database: DatabaseSync;

    constructor(path = QuizRepositorySqliteAdapter.DEFAULT_PATH) {
        mkdirSync(dirname(path), { recursive: true });
        this.database = new DatabaseSync(path, { enableForeignKeyConstraints: true });
        this.database.exec(readFileSync(QuizRepositorySqliteAdapter.SCHEMA_PATH, "utf8"));
    }

    async findLatest(buildingId: string): Promise<Quiz | undefined> {
        const row = this.database
            .prepare(`${QuizRepositorySqliteAdapter.SELECT_QUIZ} WHERE building_id = ? ORDER BY version DESC LIMIT 1`)
            .get(buildingId) as QuizRow | undefined;
        return row && this.toQuiz(row);
    }

    async find({ buildingId, version }: QuizReference): Promise<Quiz | undefined> {
        const row = this.database
            .prepare(`${QuizRepositorySqliteAdapter.SELECT_QUIZ} WHERE building_id = ? AND version = ?`)
            .get(buildingId, version) as QuizRow | undefined;
        return row && this.toQuiz(row);
    }

    async save(quiz: Quiz): Promise<void> {
        this.database.exec("BEGIN");
        try {
            this.insertQuiz(quiz);
            this.database.exec("COMMIT");
        } catch (error) {
            this.database.exec("ROLLBACK");
            if (this.isUniqueViolation(error)) {
                throw new QuizVersionAlreadySavedError(quiz.buildingId, quiz.version, { cause: error });
            }
            throw error;
        }
    }

    close(): void {
        this.database.close();
    }

    private toQuiz({ id, ...quiz }: QuizRow): Quiz {
        const options = this.database
            .prepare(
                `SELECT question_id AS questionId, option_id AS id, text, is_correct AS isCorrect
                FROM question_options WHERE quiz_id = ? ORDER BY rowid`,
            )
            .all(id) as unknown as OptionRow[];
        const questions = this.database
            .prepare(
                `SELECT id, text, source_quote AS sourceQuote, risk
                FROM questions WHERE quiz_id = ? ORDER BY position`,
            )
            .all(id) as unknown as QuestionRow[];
        return new Quiz({ ...quiz, questions: questions.map((row) => this.toQuestion(row, options)) });
    }

    private toQuestion(row: QuestionRow, quizOptions: readonly OptionRow[]): Question {
        const options = quizOptions.filter(({ questionId }) => questionId === row.id);
        return new Question({
            ...row,
            options: options.map(({ id, text }) => ({ id, text })),
            correctOptionIds: options.filter(({ isCorrect }) => isCorrect).map(({ id }) => id),
        });
    }

    private insertQuiz(quiz: Quiz): void {
        const quizId = randomUUID();
        this.database
            .prepare(
                `INSERT INTO quizzes (id, building_id, version, house_rules_hash, generated_by, judged_by, strategy)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
                quizId,
                quiz.buildingId,
                quiz.version,
                quiz.houseRulesHash,
                quiz.generatedBy,
                quiz.judgedBy,
                quiz.strategy,
            );
        quiz.questions.forEach((question, position) =>
            this.insertQuestion(quizId, question, position, quiz.weights[position]),
        );
    }

    private insertQuestion(quizId: string, question: Question, position: number, weight: number): void {
        this.database
            .prepare(
                `INSERT INTO questions (quiz_id, id, position, text, source_quote, risk, weight)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(quizId, question.id, position, question.text, question.sourceQuote, question.risk, weight);
        const insertOption = this.database.prepare(
            `INSERT INTO question_options (quiz_id, question_id, option_id, text, is_correct)
            VALUES (?, ?, ?, ?, ?)`,
        );
        question.options.forEach(({ id, text }) =>
            insertOption.run(quizId, question.id, id, text, Number(question.correctOptionIds.has(id))),
        );
    }

    private isUniqueViolation(error: unknown): boolean {
        return (
            error instanceof Error &&
            "errcode" in error &&
            error.errcode === QuizRepositorySqliteAdapter.SQLITE_CONSTRAINT_UNIQUE
        );
    }
}
