import { describe, expect, it } from "vitest";
import { AttemptNotFoundError } from "../../../../src/application/errors/attempt-not-found-error.ts";
import { GetAttempt } from "../../../../src/application/use-cases/get-attempt.ts";
import { StartAttempt } from "../../../../src/application/use-cases/start-attempt.ts";
import { StartRetake } from "../../../../src/application/use-cases/start-retake.ts";
import { SubmitAttempt } from "../../../../src/application/use-cases/submit-attempt.ts";
import { arrangeAttempts, BUILDING, GUEST, shownOnQuiz, TWO_MISSED } from "./__fixtures__/attempt-use-cases.fixture.ts";

const RETAKE_ALL_RIGHT = shownOnQuiz([
    { questionId: "q1", optionIds: ["A"] },
    { questionId: "q3", optionIds: ["A", "C"] },
]);

const arrange = () => {
    const { generateQuiz, quizzes, attempts, now } = arrangeAttempts();
    return {
        useCase: new GetAttempt(quizzes, attempts),
        start: new StartAttempt(generateQuiz, quizzes, attempts, now),
        submit: new SubmitAttempt(quizzes, attempts, now),
        retake: new StartRetake(quizzes, attempts, now),
    };
};

describe("GetAttempt", () => {
    it("returns the same questions in the same order before submit, without a result", async () => {
        const { useCase, start } = arrange();
        const started = await start.execute({ buildingId: BUILDING.id, guestReference: GUEST });

        const reloaded = await useCase.execute({ attemptId: started.attemptId });

        expect(reloaded).toEqual({ ...started, result: undefined });
    });

    it("says which questions take more than one answer", async () => {
        const { useCase, start } = arrange();
        const started = await start.execute({ buildingId: BUILDING.id, guestReference: GUEST });

        const reloaded = await useCase.execute({ attemptId: started.attemptId });

        expect(reloaded.questions.filter(({ multipleAnswer }) => multipleAnswer).map(({ id }) => id)).toEqual([
            "q3",
            "q6",
        ]);
    });

    it("returns the stored result after submit", async () => {
        const { useCase, start, submit } = arrange();
        const started = await start.execute({ buildingId: BUILDING.id, guestReference: GUEST });
        const submitted = await submit.execute({ attemptId: started.attemptId, answers: TWO_MISSED });

        const reloaded = await useCase.execute({ attemptId: started.attemptId });

        expect(reloaded).toEqual({ ...started, result: submitted });
    });

    it("keeps an earlier attempt's result as it was when a later retake is submitted", async () => {
        const { useCase, start, submit, retake } = arrange();
        const started = await start.execute({ buildingId: BUILDING.id, guestReference: GUEST });
        const submitted = await submit.execute({ attemptId: started.attemptId, answers: TWO_MISSED });
        const second = await retake.execute({ attemptId: started.attemptId });
        const retaken = await submit.execute({ attemptId: second.attemptId, answers: RETAKE_ALL_RIGHT });

        const reloaded = await useCase.execute({ attemptId: started.attemptId });

        expect(reloaded.result).toEqual(submitted);
        expect(retaken).toMatchObject({ percentage: 100, combinedPercentage: 100, passed: true });
    });

    it("throws AttemptNotFoundError for an unknown attempt", async () => {
        const { useCase } = arrange();

        await expect(useCase.execute({ attemptId: "missing" })).rejects.toThrow(AttemptNotFoundError);
    });
});
