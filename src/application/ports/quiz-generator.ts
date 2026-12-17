import type { HouseRules } from "../../domain/house-rules.ts";
import type { MissedRule } from "../../domain/past-mistakes.ts";
import type { GeneratedQuiz } from "../schemas/generated-quiz-schema.ts";

export type QuizGeneration = {
    readonly modelName: string;
    readonly quiz: GeneratedQuiz;
};

export type FocusRule = MissedRule;

export interface QuizGenerator {
    generate(houseRules: HouseRules, focus?: readonly FocusRule[]): Promise<QuizGeneration>;
}
