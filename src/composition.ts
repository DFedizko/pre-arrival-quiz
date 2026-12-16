import { BuildingCatalogJsonAdapter } from "./adapters/config/building-catalog-json-adapter.ts";
import type { UseCases } from "./adapters/http/build-app.ts";
import { HouseRulesSourceHttpAdapter } from "./adapters/house-rules/house-rules-source-http-adapter.ts";
import { QuestionJudgeAiSdkAdapter } from "./adapters/llm/question-judge-ai-sdk-adapter.ts";
import { QuizGeneratorAiSdkAdapter } from "./adapters/llm/quiz-generator-ai-sdk-adapter.ts";
import { AttemptRepositorySqliteAdapter } from "./adapters/persistence/attempt-repository-sqlite-adapter.ts";
import { QuizRepositorySqliteAdapter } from "./adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { GenerateQuiz } from "./application/use-cases/generate-quiz.ts";
import { GetAttempt } from "./application/use-cases/get-attempt.ts";
import { StartAttempt } from "./application/use-cases/start-attempt.ts";
import { StartRetake } from "./application/use-cases/start-retake.ts";
import { SubmitAttempt } from "./application/use-cases/submit-attempt.ts";

export const createUseCases = (databasePath = QuizRepositorySqliteAdapter.DEFAULT_PATH): UseCases => {
    const quizzes = new QuizRepositorySqliteAdapter(databasePath);
    const attempts = new AttemptRepositorySqliteAdapter(databasePath);
    const generateQuiz = new GenerateQuiz(
        new BuildingCatalogJsonAdapter(),
        new HouseRulesSourceHttpAdapter(),
        new QuizGeneratorAiSdkAdapter(),
        new QuestionJudgeAiSdkAdapter(),
        quizzes,
    );
    return {
        generateQuiz,
        startAttempt: new StartAttempt(generateQuiz, quizzes, attempts),
        getAttempt: new GetAttempt(quizzes, attempts),
        submitAttempt: new SubmitAttempt(quizzes, attempts),
        startRetake: new StartRetake(quizzes, attempts),
    };
};
