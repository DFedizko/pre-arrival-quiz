import type { HouseRules } from "../../domain/house-rules.ts";
import type { GeneratedQuiz } from "../schemas/generated-quiz-schema.ts";

export type QuizGeneration = {
    readonly modelName: string;
    readonly quiz: GeneratedQuiz;
};

export interface QuizGenerator {
    generate(houseRules: HouseRules): Promise<QuizGeneration>;
}
