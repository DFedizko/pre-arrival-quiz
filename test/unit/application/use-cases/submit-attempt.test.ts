import { describe, expect, it } from "vitest";
import { AttemptNotFoundError } from "../../../../src/application/errors/attempt-not-found-error.ts";
import { SubmitAttempt } from "../../../../src/application/use-cases/submit-attempt.ts";
import { Attempt } from "../../../../src/domain/attempt.ts";
import { AnswersMismatchError } from "../../../../src/domain/errors/answers-mismatch-error.ts";
import { DomainError } from "../../../../src/domain/errors/domain-error.ts";
import { ALL_RIGHT, arrangeAttempts, GUEST, NOW, QUIZ, TWO_MISSED } from "./__fixtures__/attempt-use-cases.fixture.ts";

const arrange = async () => {
    const { quizzes, attempts, now } = arrangeAttempts();
    const attempt = Attempt.create(QUIZ, GUEST, NOW);
    await attempts.save(attempt);
    return { useCase: new SubmitAttempt(quizzes, attempts, now), attempts, attempt };
};

describe("SubmitAttempt", () => {
    it("scores and stores the answers of the attempt", async () => {
        const { useCase, attempts, attempt } = await arrange();

        await useCase.execute({ attemptId: attempt.id, answers: TWO_MISSED });

        const stored = await attempts.find(attempt.id);
        expect(stored?.result).toMatchObject({ submittedAt: NOW, answers: expect.any(Array) });
        expect(stored?.result?.answers.map(({ points }) => points)).toEqual([0, 4, 2, 4, 4, 4]);
    });

    it("returns the attempt score, combined percentage, passed and missed questions with their quotes", async () => {
        const { useCase, attempt } = await arrange();
        const [first, , third] = QUIZ.questions;

        const output = await useCase.execute({ attemptId: attempt.id, answers: TWO_MISSED });

        expect(output).toEqual({
            attemptId: attempt.id,
            attemptNumber: 1,
            score: 3.17,
            percentage: 79.2,
            combinedPercentage: 79.2,
            passed: false,
            missedQuestions: [first, third].map((question) => ({
                id: question?.id,
                text: question?.text,
                sourceQuote: question?.sourceQuote,
            })),
        });
    });

    it("passes a guest who answers everything right", async () => {
        const { useCase, attempt } = await arrange();

        const output = await useCase.execute({ attemptId: attempt.id, answers: ALL_RIGHT });

        expect(output).toMatchObject({ percentage: 100, passed: true, missedQuestions: [] });
    });

    it("returns the stored result on a second submit, without rescoring", async () => {
        const { useCase, attempts, attempt } = await arrange();
        const first = await useCase.execute({ attemptId: attempt.id, answers: TWO_MISSED });
        const stored = await attempts.find(attempt.id);

        const second = await useCase.execute({ attemptId: attempt.id, answers: ALL_RIGHT });

        expect(second).toEqual(first);
        expect(await attempts.find(attempt.id)).toBe(stored);
    });

    it("rejects answers that leave out a question of the attempt, storing nothing", async () => {
        const { useCase, attempts, attempt } = await arrange();

        const result = useCase.execute({ attemptId: attempt.id, answers: ALL_RIGHT.slice(1) });

        await expect(result).rejects.toThrow(AnswersMismatchError);
        expect((await attempts.find(attempt.id))?.result).toBeUndefined();
    });

    it("rejects an option id that does not exist in the question", async () => {
        const { useCase, attempt } = await arrange();
        const answers = ALL_RIGHT.with(0, { questionId: "q1", optionIds: ["Z"] });

        await expect(useCase.execute({ attemptId: attempt.id, answers })).rejects.toThrow(DomainError);
    });

    it("throws AttemptNotFoundError for an unknown attempt", async () => {
        const { useCase } = await arrange();

        const result = useCase.execute({ attemptId: "missing", answers: ALL_RIGHT });

        await expect(result).rejects.toThrow(AttemptNotFoundError);
    });
});
