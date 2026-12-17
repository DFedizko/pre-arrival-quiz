import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BuildingCatalogJsonAdapter } from "../../../../../../src/adapters/config/building-catalog-json-adapter.ts";
import { buildApp } from "../../../../../../src/adapters/http/build-app.ts";
import { AttemptRepositorySqliteAdapter } from "../../../../../../src/adapters/persistence/attempt-repository-sqlite-adapter.ts";
import { MostMissedReportSqliteAdapter } from "../../../../../../src/adapters/persistence/most-missed-report-sqlite-adapter.ts";
import { QuizRepositorySqliteAdapter } from "../../../../../../src/adapters/persistence/quiz-repository-sqlite-adapter.ts";
import type { QuizGeneration } from "../../../../../../src/application/ports/quiz-generator.ts";
import { GenerateQuiz } from "../../../../../../src/application/use-cases/generate-quiz.ts";
import { GenerateQuizFromPastMistakes } from "../../../../../../src/application/use-cases/generate-quiz-from-past-mistakes.ts";
import { GetAttempt } from "../../../../../../src/application/use-cases/get-attempt.ts";
import { GetMostMissedReport } from "../../../../../../src/application/use-cases/get-most-missed-report.ts";
import { ListBuildings } from "../../../../../../src/application/use-cases/list-buildings.ts";
import { StartAttempt } from "../../../../../../src/application/use-cases/start-attempt.ts";
import { StartRetake } from "../../../../../../src/application/use-cases/start-retake.ts";
import { SubmitAttempt } from "../../../../../../src/application/use-cases/submit-attempt.ts";
import { FixtureHouseRulesSource } from "../../../../../__fakes__/fixture-house-rules-source.fake.ts";
import { PINE_COURT_QUESTIONS } from "../../../../../__fixtures__/generated-quizzes.fixture.ts";
import { StubQuestionJudge } from "../../../../../__stubs__/question-judge.stub.ts";
import { StubQuizGenerator } from "../../../../../__stubs__/quiz-generator.stub.ts";

export type QuizServer = {
    readonly url: string;
    readonly generator: StubQuizGenerator;
    readonly stop: () => Promise<void>;
};

export const PINE_COURT_GENERATION: QuizGeneration = {
    modelName: "stub/generator",
    quiz: { questions: PINE_COURT_QUESTIONS },
};

export const startQuizServer = async (
    generations: readonly (QuizGeneration | Error)[] = [PINE_COURT_GENERATION],
): Promise<QuizServer> => {
    const folder = join(tmpdir(), `quiz-e2e-${randomUUID()}`);
    const databasePath = join(folder, "quiz.db");
    const generator = new StubQuizGenerator(generations);
    const quizzes = new QuizRepositorySqliteAdapter(databasePath);
    const attempts = new AttemptRepositorySqliteAdapter(databasePath);
    const report = new MostMissedReportSqliteAdapter(databasePath);
    const buildings = new BuildingCatalogJsonAdapter();
    const houseRulesSource = new FixtureHouseRulesSource();
    const judge = new StubQuestionJudge();
    const generateQuiz = new GenerateQuiz(buildings, houseRulesSource, generator, judge, quizzes);
    const app = buildApp({
        generateQuiz,
        generateQuizFromPastMistakes: new GenerateQuizFromPastMistakes(
            buildings,
            houseRulesSource,
            generator,
            judge,
            quizzes,
            report,
        ),
        listBuildings: new ListBuildings(buildings),
        startAttempt: new StartAttempt(generateQuiz, quizzes, attempts),
        getAttempt: new GetAttempt(quizzes, attempts),
        submitAttempt: new SubmitAttempt(quizzes, attempts),
        startRetake: new StartRetake(quizzes, attempts),
        getMostMissedReport: new GetMostMissedReport(buildings, quizzes, report),
    });
    const url = await app.listen({ port: 0, host: "127.0.0.1" });
    const stop = async () => {
        await app.close();
        quizzes.close();
        attempts.close();
        report.close();
        await rm(folder, { recursive: true, force: true });
    };
    return { url, generator, stop };
};
