import { BuildingCatalogJsonAdapter } from "./adapters/config/building-catalog-json-adapter.ts";
import { HouseRulesSourceHttpAdapter } from "./adapters/house-rules/house-rules-source-http-adapter.ts";
import { QuestionJudgeAiSdkAdapter } from "./adapters/llm/question-judge-ai-sdk-adapter.ts";
import { QuizGeneratorAiSdkAdapter } from "./adapters/llm/quiz-generator-ai-sdk-adapter.ts";
import { QuizRepositorySqliteAdapter } from "./adapters/persistence/quiz-repository-sqlite-adapter.ts";
import { GenerateQuiz } from "./application/use-cases/generate-quiz.ts";

export const createGenerateQuiz = (databasePath = QuizRepositorySqliteAdapter.DEFAULT_PATH) =>
    new GenerateQuiz(
        new BuildingCatalogJsonAdapter(),
        new HouseRulesSourceHttpAdapter(),
        new QuizGeneratorAiSdkAdapter(),
        new QuestionJudgeAiSdkAdapter(),
        new QuizRepositorySqliteAdapter(databasePath),
    );
