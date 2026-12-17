import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { QuizRepositorySqliteAdapter } from "../../../../src/adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { QuizVersionAlreadySavedError } from "../../../../src/application/errors/quiz-version-already-saved-error.ts";
import { Question } from "../../../../src/domain/question.ts";
import { Quiz } from "../../../../src/domain/quiz.ts";
import type { QuizStrategy } from "../../../../src/domain/quiz-strategy.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";

const IN_MEMORY = ":memory:";

const SHUFFLED_OPTIONS = [
    { id: "D", text: "Leave the car at the entrance" },
    { id: "B", text: "Register the plate at the desk" },
    { id: "A", text: "Park in the garage" },
    { id: "C", text: "Park on the street" },
];

const RISKS = ["low", "low", "medium", "medium", "high", "high"] as const;

const QUESTIONS = HARBOR_LOFTS_QUESTIONS.map(
    (candidate, index) => new Question({ ...candidate, id: `q${index + 1}`, risk: RISKS[index] ?? "low" }),
);

const PARKING_QUESTION = new Question({
    id: "q7",
    text: "Where do guests park?",
    sourceQuote: "Guests park in the garage after registering their plate.",
    options: SHUFFLED_OPTIONS,
    correctOptionIds: ["B", "A"],
    risk: "high",
});

const buildQuiz = (buildingId: string, version = 1, houseRulesHash = "a".repeat(64), strategy?: QuizStrategy) =>
    new Quiz({
        strategy,
        buildingId,
        version,
        houseRulesHash,
        generatedBy: "groq/openai/gpt-oss-120b",
        judgedBy: "groq/qwen/qwen3-32b",
        questions: [...QUESTIONS, PARKING_QUESTION],
    });

const openRepositories: QuizRepositorySqliteAdapter[] = [];
const createdFolders: string[] = [];

const openRepository = (path = IN_MEMORY) => {
    const repository = new QuizRepositorySqliteAdapter(path);
    openRepositories.push(repository);
    return repository;
};

const createDatabasePath = () => {
    const path = join(tmpdir(), `quiz-${randomUUID()}`, "quiz.db");
    createdFolders.push(dirname(path));
    return path;
};

const countRows = (path: string) => {
    const database = new DatabaseSync(path, { readOnly: true });
    const count = (table: string) => database.prepare(`SELECT COUNT(*) AS rows FROM ${table}`).get()?.rows;
    const counts = { quizzes: count("quizzes"), questions: count("questions"), options: count("question_options") };
    database.close();
    return counts;
};

const toPlainQuestion = ({ id, text, sourceQuote, options, correctOptionIds, risk }: Question) => ({
    id,
    text,
    sourceQuote,
    options,
    correctOptionIds: [...correctOptionIds],
    risk,
});

const toPlainQuiz = (quiz: Quiz | undefined) =>
    quiz && {
        buildingId: quiz.buildingId,
        version: quiz.version,
        houseRulesHash: quiz.houseRulesHash,
        generatedBy: quiz.generatedBy,
        judgedBy: quiz.judgedBy,
        strategy: quiz.strategy,
        weights: quiz.weights,
        questions: quiz.questions.map(toPlainQuestion),
    };

afterEach(async () => {
    openRepositories.splice(0).forEach((repository) => repository.close());
    await Promise.all(createdFolders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("QuizRepositorySqliteAdapter", () => {
    it("rebuilds a saved quiz with the same questions, options, order and weights", async () => {
        const repository = openRepository();
        const quiz = buildQuiz("harbor-lofts");
        await repository.save(quiz);

        const found = await repository.findLatest("harbor-lofts");

        expect(found).toBeInstanceOf(Quiz);
        expect(toPlainQuiz(found)).toEqual(toPlainQuiz(quiz));
    });

    it("keeps the strategy a quiz was generated with", async () => {
        const repository = openRepository();
        await repository.save(buildQuiz("harbor-lofts", 1));
        await repository.save(buildQuiz("harbor-lofts", 2, "a".repeat(64), "past-mistakes"));

        const first = await repository.find({ buildingId: "harbor-lofts", version: 1 });
        const latest = await repository.findLatest("harbor-lofts");

        expect(first?.strategy).toBe("full");
        expect(latest?.strategy).toBe("past-mistakes");
    });

    it("finds the highest version of the building", async () => {
        const repository = openRepository();
        await repository.save(buildQuiz("harbor-lofts", 1));
        await repository.save(buildQuiz("harbor-lofts", 3, "c".repeat(64)));
        await repository.save(buildQuiz("harbor-lofts", 2));
        await repository.save(buildQuiz("pine-court", 4));

        const found = await repository.findLatest("harbor-lofts");

        expect(found).toMatchObject({ version: 3, houseRulesHash: "c".repeat(64) });
    });

    it("finds an older version by building and version", async () => {
        const repository = openRepository();
        await repository.save(buildQuiz("harbor-lofts", 1, "b".repeat(64)));
        await repository.save(buildQuiz("harbor-lofts", 2));

        const found = await repository.find({ buildingId: "harbor-lofts", version: 1 });

        expect(found).toMatchObject({ version: 1, houseRulesHash: "b".repeat(64) });
    });

    it("finds no quiz for a version that was never saved", async () => {
        const repository = openRepository();
        await repository.save(buildQuiz("harbor-lofts", 1));

        expect(await repository.find({ buildingId: "harbor-lofts", version: 2 })).toBeUndefined();
    });

    it("finds nothing for a building without saved quizzes", async () => {
        const repository = openRepository();
        await repository.save(buildQuiz("harbor-lofts"));

        expect(await repository.findLatest("pine-court")).toBeUndefined();
    });

    it("refuses a second quiz with the same building and version, keeping the first whole", async () => {
        const path = createDatabasePath();
        const repository = openRepository(path);
        const first = buildQuiz("harbor-lofts", 1);
        await repository.save(first);

        const save = repository.save(buildQuiz("harbor-lofts", 1, "b".repeat(64)));

        await expect(save).rejects.toThrow(QuizVersionAlreadySavedError);
        await expect(save).rejects.toMatchObject({ buildingId: "harbor-lofts", version: 1 });
        expect(toPlainQuiz(await repository.findLatest("harbor-lofts"))).toEqual(toPlainQuiz(first));
        expect(countRows(path)).toEqual({ quizzes: 1, questions: 7, options: 28 });
    });

    it("keeps saved quizzes in a database file after it is reopened", async () => {
        const path = createDatabasePath();
        const quiz = buildQuiz("pine-court", 2);
        const writer = new QuizRepositorySqliteAdapter(path);
        await writer.save(quiz);
        writer.close();

        const found = await openRepository(path).findLatest("pine-court");

        expect(toPlainQuiz(found)).toEqual(toPlainQuiz(quiz));
    });
});
