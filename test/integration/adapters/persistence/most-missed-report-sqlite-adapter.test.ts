import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AttemptRepositorySqliteAdapter } from "../../../../src/adapters/persistence/attempt-repository-sqlite-adapter.ts";
import { MostMissedReportSqliteAdapter } from "../../../../src/adapters/persistence/most-missed-report-sqlite-adapter.ts";
import { QuizRepositorySqliteAdapter } from "../../../../src/adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { Attempt } from "../../../../src/domain/attempt.ts";
import { Question } from "../../../../src/domain/question.ts";
import { Quiz } from "../../../../src/domain/quiz.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../../__fixtures__/generated-quizzes.fixture.ts";

const AT = new Date("2026-12-16T10:00:00.000Z");
const HARBOR_LOFTS = { buildingId: "harbor-lofts", version: 1 };
const ALL_RIGHT = { q1: ["A"], q2: ["A"], q3: ["A", "C"], q4: ["A"], q5: ["A"], q6: ["B", "D"] };

type Picks = Partial<Record<keyof typeof ALL_RIGHT, string[]>>;

const buildQuiz = (version: number) =>
    new Quiz({
        buildingId: "harbor-lofts",
        version,
        houseRulesHash: "a".repeat(64),
        generatedBy: "stub/generator",
        judgedBy: "stub/judge",
        questions: HARBOR_LOFTS_QUESTIONS.map(
            (candidate, index) => new Question({ ...candidate, id: `q${index + 1}` }),
        ),
    });

const QUIZ = buildQuiz(1);

const createdFolders: string[] = [];
const openDatabases: { close(): void }[] = [];

const arrange = async () => {
    const path = join(tmpdir(), `report-${randomUUID()}`, "quiz.db");
    createdFolders.push(dirname(path));
    const quizzes = new QuizRepositorySqliteAdapter(path);
    const attempts = new AttemptRepositorySqliteAdapter(path);
    const report = new MostMissedReportSqliteAdapter(path);
    openDatabases.push(quizzes, attempts, report);
    await quizzes.save(QUIZ);
    return { quizzes, attempts, report };
};

const answer = (attempt: Attempt, quiz: Quiz, picks: Picks) =>
    attempt.submit(
        quiz,
        new Map(attempt.questionIds.map((id) => [id, { ...ALL_RIGHT, ...picks }[id as keyof Picks] ?? []])),
        AT,
    );

const submitFirst = (guest: string, picks: Picks, quiz = QUIZ) => answer(Attempt.create(quiz, guest, AT), quiz, picks);

afterEach(async () => {
    openDatabases.splice(0).forEach((database) => database.close());
    await Promise.all(createdFolders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("MostMissedReportSqliteAdapter", () => {
    it("counts submitted first attempts only, most missed first", async () => {
        const { quizzes, attempts, report } = await arrange();
        const versionTwo = buildQuiz(2);
        await quizzes.save(versionTwo);
        const firstOfGuestOne = submitFirst("guest-1", { q1: ["B"], q2: ["C"] });
        const retake = answer(firstOfGuestOne.retake(AT), QUIZ, { q1: ["B"] });
        const seeded = [
            firstOfGuestOne,
            retake,
            submitFirst("guest-2", { q1: ["B"], q3: ["A"] }),
            submitFirst("guest-3", {}),
            Attempt.create(QUIZ, "guest-4", AT),
            submitFirst("guest-5", { q4: ["B"] }, versionTwo),
        ];
        await seeded.reduce(async (previous, attempt) => {
            await previous;
            await attempts.save(attempt);
        }, Promise.resolve());

        const stats = await report.countFirstAttempts(HARBOR_LOFTS);

        expect(stats.map(({ id }) => id)).toEqual(["q1", "q3", "q2", "q6", "q5", "q4"]);
        expect(stats[0]).toEqual({
            id: "q1",
            text: "When does check-in open?",
            sourceQuote: "Check-in opens at **4:00 PM**.",
            risk: "low",
            firstAttempts: 3,
            missedCount: 2,
            mostPickedWrongOption: { id: "B", text: "Second option", count: 2 },
            mostPickedRightCount: 1,
        });
        expect(
            stats
                .slice(1)
                .map(({ missedCount, mostPickedWrongOption, mostPickedRightCount }) => [
                    missedCount,
                    mostPickedWrongOption?.id ?? null,
                    mostPickedRightCount,
                ]),
        ).toEqual([
            [1, null, 3],
            [1, "C", 2],
            [0, null, 3],
            [0, null, 3],
            [0, null, 3],
        ]);
    });

    it("finds nothing when no first attempt is submitted", async () => {
        const { attempts, report } = await arrange();
        await attempts.save(Attempt.create(QUIZ, "guest-1", AT));

        const stats = await report.countFirstAttempts(HARBOR_LOFTS);

        expect(stats).toEqual([]);
    });
});
