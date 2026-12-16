import { describe, expect, it } from "vitest";
import { BuildingNotFoundError } from "../../../../src/application/errors/building-not-found-error.ts";
import { QuizUnavailableError } from "../../../../src/application/errors/quiz-unavailable-error.ts";
import { StartAttempt } from "../../../../src/application/use-cases/start-attempt.ts";
import { buildQuiz } from "../../__fixtures__/quizzes.fixture.ts";
import { arrangeAttempts, BUILDING, GUEST, NOW, QUIZ, UNREACHABLE } from "./__fixtures__/attempt-use-cases.fixture.ts";

type Scenario = Parameters<typeof arrangeAttempts>[0];

const arrange = (scenario?: Scenario) => {
    const { generateQuiz, quizzes, attempts, now } = arrangeAttempts(scenario);
    return { useCase: new StartAttempt(generateQuiz, quizzes, attempts, now), attempts };
};

const START = { buildingId: BUILDING.id, guestReference: GUEST };

describe("StartAttempt", () => {
    it("starts and stores attempt 1 of the guest on the building's latest quiz", async () => {
        const { useCase, attempts } = arrange();

        const output = await useCase.execute(START);

        expect(output).toMatchObject({ buildingId: BUILDING.id, quizVersion: 1, attemptNumber: 1 });
        expect(attempts.saved).toHaveLength(1);
        expect(attempts.saved[0]).toMatchObject({ id: output.attemptId, guestReference: GUEST, startedAt: NOW });
    });

    it("returns every question in quiz order, without the correct answers or quotes", async () => {
        const { useCase } = arrange();

        const output = await useCase.execute(START);

        const firstQuestion = QUIZ.questions[0];
        expect(output.questions.map(({ id }) => id)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
        expect(output.questions[0]).toEqual({
            id: "q1",
            text: firstQuestion?.text,
            options: firstQuestion?.options,
            multipleAnswer: false,
        });
    });

    it("says which questions take more than one answer, without saying which ones", async () => {
        const { useCase } = arrange();

        const output = await useCase.execute(START);

        expect(output.questions.map(({ multipleAnswer }) => multipleAnswer)).toEqual([
            false,
            false,
            true,
            false,
            false,
            true,
        ]);
    });

    it("returns the guest's existing attempt 1 instead of starting a second one", async () => {
        const { useCase, attempts } = arrange();
        const first = await useCase.execute(START);

        const again = await useCase.execute(START);

        expect(again).toEqual(first);
        expect(attempts.saved).toHaveLength(1);
    });

    it("starts on the latest saved quiz when the house rules cannot be fetched", async () => {
        const { useCase } = arrange({ saved: [QUIZ, buildQuiz(BUILDING.id, 2)], houseRules: UNREACHABLE });

        const output = await useCase.execute(START);

        expect(output.quizVersion).toBe(2);
    });

    it("throws QuizUnavailableError when no quiz can be generated or found", async () => {
        const { useCase, attempts } = arrange({ saved: [], houseRules: UNREACHABLE });

        await expect(useCase.execute(START)).rejects.toThrow(QuizUnavailableError);
        expect(attempts.saved).toEqual([]);
    });

    it("throws BuildingNotFoundError for an unknown building", async () => {
        const { useCase } = arrange();

        const result = useCase.execute({ ...START, buildingId: "nowhere-towers" });

        await expect(result).rejects.toThrow(BuildingNotFoundError);
    });
});
