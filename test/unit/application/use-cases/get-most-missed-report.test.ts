import { describe, expect, it } from "vitest";
import { BuildingNotFoundError } from "../../../../src/application/errors/building-not-found-error.ts";
import type { QuestionMissStats } from "../../../../src/application/ports/most-missed-report-query.ts";
import { GetMostMissedReport } from "../../../../src/application/use-cases/get-most-missed-report.ts";
import type { Quiz } from "../../../../src/domain/quiz.ts";
import { buildQuiz } from "../../__fixtures__/quizzes.fixture.ts";
import { InMemoryQuizRepository } from "./__fakes__/in-memory-quiz-repository.fake.ts";
import { StubBuildingCatalog } from "./__stubs__/building-catalog.stub.ts";
import { StubMostMissedReportQuery } from "./__stubs__/most-missed-report-query.stub.ts";
import { BUILDING } from "./__fixtures__/attempt-use-cases.fixture.ts";

const missStats = (overrides: Partial<QuestionMissStats>): QuestionMissStats => ({
    id: "q1",
    text: "When does check-in open?",
    sourceQuote: "Check-in opens at **4:00 PM**.",
    risk: "low",
    firstAttempts: 3,
    missedCount: 0,
    mostPickedWrongOption: null,
    mostPickedRightCount: 3,
    ...overrides,
});

const arrange = (saved: readonly Quiz[], stats: readonly QuestionMissStats[] = []) => {
    const quizzes = new InMemoryQuizRepository();
    quizzes.saved.push(...saved);
    const query = new StubMostMissedReportQuery(stats);
    const useCase = new GetMostMissedReport(new StubBuildingCatalog([BUILDING]), quizzes, query);
    return { useCase, query };
};

describe("GetMostMissedReport", () => {
    it("reports the latest quiz version with the share missed per question", async () => {
        const stats = [missStats({ id: "q2", missedCount: 2 }), missStats({ id: "q1", missedCount: 0 })];
        const { useCase, query } = arrange([buildQuiz(BUILDING.id, 1), buildQuiz(BUILDING.id, 2)], stats);

        const report = await useCase.execute({ buildingId: BUILDING.id });

        expect(query.received).toEqual([{ buildingId: BUILDING.id, version: 2 }]);
        expect(report).toMatchObject({ buildingId: BUILDING.id, quizVersion: 2, quizStrategy: "full" });
        expect(report.questions.map(({ id, missedPercentage }) => [id, missedPercentage])).toEqual([
            ["q2", 66.67],
            ["q1", 0],
        ]);
    });

    it("flags a wrong option picked more than every right one", async () => {
        const wrongOption = { id: "B", text: "Second option", count: 2 };
        const stats = [
            missStats({ missedCount: 2, mostPickedWrongOption: wrongOption, mostPickedRightCount: 1 }),
            missStats({ missedCount: 2, mostPickedWrongOption: wrongOption, mostPickedRightCount: 2 }),
            missStats({ missedCount: 1, mostPickedRightCount: 2 }),
        ];
        const { useCase } = arrange([buildQuiz(BUILDING.id, 1)], stats);

        const { questions } = await useCase.execute({ buildingId: BUILDING.id });

        expect(questions.map(({ wrongOptionBeatsRight }) => wrongOptionBeatsRight)).toEqual([true, false, false]);
        expect(questions[0]).toEqual({
            id: "q1",
            text: "When does check-in open?",
            sourceQuote: "Check-in opens at **4:00 PM**.",
            risk: "low",
            firstAttempts: 3,
            missedCount: 2,
            missedPercentage: 66.67,
            mostPickedWrongOption: wrongOption,
            wrongOptionBeatsRight: true,
        });
    });

    it("reports no question before any quiz is generated", async () => {
        const { useCase, query } = arrange([]);

        const report = await useCase.execute({ buildingId: BUILDING.id });

        expect(report).toEqual({ buildingId: BUILDING.id, quizVersion: null, quizStrategy: null, questions: [] });
        expect(query.received).toEqual([]);
    });

    it("rejects an unknown building", async () => {
        const { useCase } = arrange([]);

        const report = useCase.execute({ buildingId: "nowhere-towers" });

        await expect(report).rejects.toThrow(BuildingNotFoundError);
    });
});
