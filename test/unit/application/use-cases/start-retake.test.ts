import { describe, expect, it } from "vitest";
import { AttemptNotFoundError } from "../../../../src/application/errors/attempt-not-found-error.ts";
import { StartRetake } from "../../../../src/application/use-cases/start-retake.ts";
import { SubmitAttempt } from "../../../../src/application/use-cases/submit-attempt.ts";
import { Attempt } from "../../../../src/domain/attempt.ts";
import { AttemptLimitReachedError } from "../../../../src/domain/errors/attempt-limit-reached-error.ts";
import { AttemptNotSubmittedError } from "../../../../src/domain/errors/attempt-not-submitted-error.ts";
import { NothingToRetakeError } from "../../../../src/domain/errors/nothing-to-retake-error.ts";
import {
    ALL_RIGHT,
    arrangeAttempts,
    GUEST,
    NOW,
    QUIZ,
    shownOnQuiz,
    TWO_MISSED,
} from "./__fixtures__/attempt-use-cases.fixture.ts";

const MISS_Q1_AGAIN = shownOnQuiz([
    { questionId: "q1", optionIds: ["B"] },
    { questionId: "q3", optionIds: ["A", "C"] },
]);

const arrange = async () => {
    const { quizzes, attempts, now } = arrangeAttempts();
    const first = Attempt.create(QUIZ, GUEST, NOW);
    await attempts.save(first);
    const submit = new SubmitAttempt(quizzes, attempts, now);
    return { useCase: new StartRetake(quizzes, attempts, now), submit, attempts, first };
};

describe("StartRetake", () => {
    it("starts and stores attempt 2 with only the questions the guest missed", async () => {
        const { useCase, submit, attempts, first } = await arrange();
        await submit.execute({ attemptId: first.id, answers: TWO_MISSED });

        const output = await useCase.execute({ attemptId: first.id });

        expect(output).toMatchObject({ buildingId: "harbor-lofts", quizVersion: 1, attemptNumber: 2 });
        expect(output.questions.map(({ id }) => id)).toEqual(["q1", "q3"]);
        expect(output.questions[0]).toEqual({
            id: "q1",
            text: QUIZ.questions[0]?.text,
            options: QUIZ.questions[0]?.options,
            multipleAnswer: false,
        });
        expect(output.questions[1]?.multipleAnswer).toBe(true);
        expect(await attempts.find(output.attemptId)).toMatchObject({ number: 2, questionIds: ["q1", "q3"] });
    });

    it("leaves the earlier attempt unchanged", async () => {
        const { useCase, submit, attempts, first } = await arrange();
        await submit.execute({ attemptId: first.id, answers: TWO_MISSED });
        const submitted = await attempts.find(first.id);

        await useCase.execute({ attemptId: first.id });

        expect(await attempts.find(first.id)).toBe(submitted);
    });

    it("retakes from the guest's latest attempt, whichever attempt id it is given", async () => {
        const { useCase, submit, first } = await arrange();
        await submit.execute({ attemptId: first.id, answers: TWO_MISSED });
        const second = await useCase.execute({ attemptId: first.id });
        await submit.execute({ attemptId: second.attemptId, answers: MISS_Q1_AGAIN });

        const third = await useCase.execute({ attemptId: first.id });

        expect(third).toMatchObject({ attemptNumber: 3, questions: [expect.objectContaining({ id: "q1" })] });
    });

    it("refuses a fourth attempt", async () => {
        const { useCase, submit, first } = await arrange();
        await submit.execute({ attemptId: first.id, answers: TWO_MISSED });
        const second = await useCase.execute({ attemptId: first.id });
        await submit.execute({ attemptId: second.attemptId, answers: MISS_Q1_AGAIN });
        const third = await useCase.execute({ attemptId: first.id });
        await submit.execute({
            attemptId: third.attemptId,
            answers: shownOnQuiz([{ questionId: "q1", optionIds: ["B"] }]),
        });

        await expect(useCase.execute({ attemptId: third.attemptId })).rejects.toThrow(AttemptLimitReachedError);
    });

    it("refuses a retake while the latest attempt is not submitted", async () => {
        const { useCase, first } = await arrange();

        await expect(useCase.execute({ attemptId: first.id })).rejects.toThrow(AttemptNotSubmittedError);
    });

    it("refuses a retake when nothing was missed", async () => {
        const { useCase, submit, first } = await arrange();
        await submit.execute({ attemptId: first.id, answers: ALL_RIGHT });

        await expect(useCase.execute({ attemptId: first.id })).rejects.toThrow(NothingToRetakeError);
    });

    it("throws AttemptNotFoundError for an unknown attempt", async () => {
        const { useCase } = await arrange();

        await expect(useCase.execute({ attemptId: "missing" })).rejects.toThrow(AttemptNotFoundError);
    });
});
