import { createQuizGenerator } from "./adapters/llm/quiz-model-chain.ts";
import { APP_NAME } from "./app-name.ts";

createQuizGenerator(process.env);
console.log(APP_NAME);
