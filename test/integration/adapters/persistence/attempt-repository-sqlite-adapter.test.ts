import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { AttemptRepositorySqliteAdapter } from "../../../../src/adapters/persistence/attempt-repository-sqlite-adapter.ts";
import { QuizRepositorySqliteAdapter } from "../../../../src/adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { AttemptAlreadySubmittedError } from "../../../../src/application/errors/attempt-already-submitted-error.ts";
import { Attempt } from "../../../../src/domain/attempt.ts";
import { Question } from "../../../../src/domain/question.ts";
import { Quiz } from "../../../../src/domain/quiz.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";

const GUEST = "guest-0042";
const STARTED_AT = new Date("2026-12-16T10:00:00.000Z");
const SUBMITTED_AT = new Date("2026-12-16T10:05:00.000Z");

const buildQuiz = (version = 1) =>
    new Quiz({
        buildingId: "harbor-lofts",
        version,
        houseRulesHash: "a".repeat(64),
        generatedBy: "groq/openai/gpt-oss-120b",
        judgedBy: "groq/qwen/qwen3-32b",
        questions: HARBOR_LOFTS_QUESTIONS.map(
            (candidate, index) => new Question({ ...candidate, id: `q${index + 1}` }),
        ),
    });

const QUIZ = buildQuiz();

const ANSWERS = new Map([
    ["q1", ["B"]],
    ["q2", ["A"]],
    ["q3", ["C", "A"]],
    ["q4", ["A"]],
    ["q5", ["A"]],
    ["q6", ["B"]],
]);

const createdFolders: string[] = [];
const openDatabases: { close(): void }[] = [];

const arrange = async () => {
    const path = join(tmpdir(), `attempts-${randomUUID()}`, "quiz.db");
    createdFolders.push(dirname(path));
    const quizzes = new QuizRepositorySqliteAdapter(path);
    const repository = new AttemptRepositorySqliteAdapter(path);
    openDatabases.push(quizzes, repository);
    await quizzes.save(QUIZ);
    await quizzes.save(buildQuiz(2));
    return { repository, path };
};

const startAttempt = (guestReference = GUEST) => Attempt.create(QUIZ, guestReference, STARTED_AT);

const countRows = (path: string, table: string) => {
    const database = new DatabaseSync(path, { readOnly: true });
    const count = database.prepare(`SELECT COUNT(*) AS rows FROM ${table}`).get()?.rows;
    database.close();
    return count;
};

const toPlainAttempt = (attempt: Attempt | undefined) =>
    attempt && {
        id: attempt.id,
        guestReference: attempt.guestReference,
        quiz: attempt.quiz,
        number: attempt.number,
        questionIds: attempt.questionIds,
        startedAt: attempt.startedAt,
        result: attempt.result,
    };

afterEach(async () => {
    openDatabases.splice(0).forEach((database) => database.close());
    await Promise.all(createdFolders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("AttemptRepositorySqliteAdapter", () => {
    it("rebuilds a started attempt with its questions in order", async () => {
        const { repository } = await arrange();
        const attempt = startAttempt();
        await repository.save(attempt);

        const found = await repository.find(attempt.id);

        expect(found).toBeInstanceOf(Attempt);
        expect(toPlainAttempt(found)).toEqual(toPlainAttempt(attempt));
    });

    it("rebuilds a submitted attempt with every selected option, its points and score", async () => {
        const { repository, path } = await arrange();
        const started = startAttempt();
        await repository.save(started);
        const submitted = started.submit(QUIZ, ANSWERS, SUBMITTED_AT);

        await repository.save(submitted);

        const found = await repository.find(started.id);
        expect(found?.isSubmitted()).toBe(true);
        expect(toPlainAttempt(found)).toEqual(toPlainAttempt(submitted));
        expect([countRows(path, "answers"), countRows(path, "answer_selections")]).toEqual([6, 7]);
    });

    it("saves a submitted attempt that was never stored as started", async () => {
        const { repository } = await arrange();
        const submitted = startAttempt().submit(QUIZ, ANSWERS, SUBMITTED_AT);

        await repository.save(submitted);

        expect(toPlainAttempt(await repository.find(submitted.id))).toEqual(toPlainAttempt(submitted));
    });

    it("finds a guest's attempts on one quiz version, in attempt order, retakes included", async () => {
        const { repository } = await arrange();
        const first = startAttempt().submit(QUIZ, ANSWERS, SUBMITTED_AT);
        const retake = first.retake(SUBMITTED_AT);
        const otherVersion = Attempt.create(buildQuiz(2), GUEST, STARTED_AT);
        await Promise.all([retake, first, startAttempt("guest-0043"), otherVersion].map((a) => repository.save(a)));

        const found = await repository.findByGuest({ buildingId: "harbor-lofts", version: 1 }, GUEST);

        expect(found.map(toPlainAttempt)).toEqual([first, retake].map(toPlainAttempt));
        expect(found[1]?.questionIds).toEqual(["q1", "q6"]);
    });

    it("finds no attempt for an unknown id or guest", async () => {
        const { repository } = await arrange();
        await repository.save(startAttempt());

        expect(await repository.find("missing")).toBeUndefined();
        expect(await repository.findByGuest({ buildingId: "harbor-lofts", version: 1 }, "guest-0099")).toEqual([]);
    });

    it("refuses to change a submitted attempt, keeping the stored result", async () => {
        const { repository } = await arrange();
        const started = startAttempt();
        const submitted = started.submit(QUIZ, ANSWERS, SUBMITTED_AT);
        await repository.save(submitted);
        const rescored = started.submit(QUIZ, new Map([...ANSWERS, ["q1", ["A"]]]), STARTED_AT);

        await expect(repository.save(rescored)).rejects.toThrow(AttemptAlreadySubmittedError);
        expect(toPlainAttempt(await repository.find(started.id))).toEqual(toPlainAttempt(submitted));
    });

    it("writes a submission in one transaction, storing nothing of it when a row fails", async () => {
        const { repository, path } = await arrange();
        const started = startAttempt();
        await repository.save(started);
        const answers = [{ questionId: "q9", optionIds: ["A"], points: 4 }];
        const result = { answers, score: 4, percentage: 100, submittedAt: SUBMITTED_AT };
        const broken = new Attempt(started.id, GUEST, started.quiz, 1, started.questionIds, STARTED_AT, result);

        await expect(repository.save(broken)).rejects.toThrow();
        expect((await repository.find(started.id))?.isSubmitted()).toBe(false);
        expect(countRows(path, "answers")).toBe(0);
    });

    it("refuses a second attempt with the same number for the guest and quiz version", async () => {
        const { repository } = await arrange();
        await repository.save(startAttempt());

        await expect(repository.save(startAttempt())).rejects.toThrow();
    });
});
