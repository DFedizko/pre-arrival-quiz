import { BuildingCatalogJsonAdapter } from "./adapters/config/building-catalog-json-adapter.ts";
import type { UseCases } from "./adapters/http/build-app.ts";
import { HouseRulesSourceHttpAdapter } from "./adapters/house-rules/house-rules-source-http-adapter.ts";
import { QuestionJudgeAiSdkAdapter } from "./adapters/llm/question-judge-ai-sdk-adapter.ts";
import { QuizGeneratorAiSdkAdapter } from "./adapters/llm/quiz-generator-ai-sdk-adapter.ts";
import { AttemptRepositorySqliteAdapter } from "./adapters/persistence/attempt-repository-sqlite-adapter.ts";
import { MostMissedReportSqliteAdapter } from "./adapters/persistence/most-missed-report-sqlite-adapter.ts";
import { QuizRepositorySqliteAdapter } from "./adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { GenerateQuiz } from "./application/use-cases/generate-quiz.ts";
import { GenerateQuizFromPastMistakes } from "./application/use-cases/generate-quiz-from-past-mistakes.ts";
import { GetAttempt } from "./application/use-cases/get-attempt.ts";
import { GetMostMissedReport } from "./application/use-cases/get-most-missed-report.ts";
import { ListBuildings } from "./application/use-cases/list-buildings.ts";
import { StartAttempt } from "./application/use-cases/start-attempt.ts";
import { StartRetake } from "./application/use-cases/start-retake.ts";
import { SubmitAttempt } from "./application/use-cases/submit-attempt.ts";

export const createUseCases = (databasePath = QuizRepositorySqliteAdapter.DEFAULT_PATH): UseCases => {
    const quizzes = new QuizRepositorySqliteAdapter(databasePath);
    const attempts = new AttemptRepositorySqliteAdapter(databasePath);
    const report = new MostMissedReportSqliteAdapter(databasePath);
    const buildings = new BuildingCatalogJsonAdapter();
    const houseRulesSource = new HouseRulesSourceHttpAdapter();
    const generator = new QuizGeneratorAiSdkAdapter();
    const judge = new QuestionJudgeAiSdkAdapter();
    const generateQuiz = new GenerateQuiz(buildings, houseRulesSource, generator, judge, quizzes);
    return {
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
    };
};
