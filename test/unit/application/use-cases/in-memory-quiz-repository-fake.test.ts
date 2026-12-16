import { describe, expect, it } from "vitest";
import { buildQuiz } from "../../__fixtures__/quizzes.fixture.ts";
import { InMemoryQuizRepository } from "./__fakes__/in-memory-quiz-repository.fake.ts";

describe("InMemoryQuizRepository", () => {
    it("finds nothing for a building without saved quizzes", async () => {
        expect(await new InMemoryQuizRepository().findLatest("harbor-lofts")).toBeUndefined();
    });

    it("finds the saved quiz with the highest version of that building", async () => {
        const repository = new InMemoryQuizRepository();
        const latest = buildQuiz("harbor-lofts", 2);
        await repository.save(latest);
        await repository.save(buildQuiz("harbor-lofts", 1));
        await repository.save(buildQuiz("pine-court", 3));

        const found = await repository.findLatest("harbor-lofts");

        expect(found).toBe(latest);
    });

    it("finds a saved quiz by building and version", async () => {
        const repository = new InMemoryQuizRepository();
        const first = buildQuiz("harbor-lofts", 1);
        await repository.save(first);
        await repository.save(buildQuiz("harbor-lofts", 2));

        const found = await repository.find({ buildingId: "harbor-lofts", version: 1 });

        expect(found).toBe(first);
    });

    it("finds nothing for a version that was never saved", async () => {
        expect(await new InMemoryQuizRepository().find({ buildingId: "harbor-lofts", version: 1 })).toBeUndefined();
    });

    it("lists every saved quiz in save order", async () => {
        const repository = new InMemoryQuizRepository();
        const quizzes = [buildQuiz("harbor-lofts", 1), buildQuiz("pine-court", 1)];

        await Promise.all(quizzes.map((quiz) => repository.save(quiz)));

        expect(repository.saved).toEqual(quizzes);
    });
});
