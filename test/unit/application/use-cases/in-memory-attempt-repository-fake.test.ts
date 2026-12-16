import { describe, expect, it } from "vitest";
import { Attempt } from "../../../../src/domain/attempt.ts";
import { buildQuiz } from "../../__fixtures__/quizzes.fixture.ts";
import { InMemoryAttemptRepository } from "./__fakes__/in-memory-attempt-repository.fake.ts";

const QUIZ = buildQuiz("harbor-lofts", 1);
const STARTED_AT = new Date("2026-12-16T10:00:00.000Z");

const startAttempt = (guestReference = "guest-0042", quiz = QUIZ) => Attempt.create(quiz, guestReference, STARTED_AT);

describe("InMemoryAttemptRepository", () => {
    it("finds a saved attempt by id", async () => {
        const repository = new InMemoryAttemptRepository();
        const attempt = startAttempt();
        await repository.save(attempt);

        expect(await repository.find(attempt.id)).toBe(attempt);
    });

    it("finds nothing for an unknown id", async () => {
        expect(await new InMemoryAttemptRepository().find("missing")).toBeUndefined();
    });

    it("replaces an attempt saved again after submit", async () => {
        const repository = new InMemoryAttemptRepository();
        const started = startAttempt();
        const answers = new Map(QUIZ.questions.map(({ id }) => [id, ["A"]]));
        const submitted = started.submit(QUIZ, answers, STARTED_AT);
        await repository.save(started);

        await repository.save(submitted);

        expect(await repository.find(started.id)).toBe(submitted);
        expect(repository.saved).toEqual([submitted]);
    });

    it("finds a guest's attempts on one quiz version only", async () => {
        const repository = new InMemoryAttemptRepository();
        const mine = startAttempt();
        const others = [startAttempt("guest-0043"), startAttempt("guest-0042", buildQuiz("harbor-lofts", 2))];
        await Promise.all([mine, ...others].map((attempt) => repository.save(attempt)));

        const found = await repository.findByGuest({ buildingId: "harbor-lofts", version: 1 }, "guest-0042");

        expect(found).toEqual([mine]);
    });
});
