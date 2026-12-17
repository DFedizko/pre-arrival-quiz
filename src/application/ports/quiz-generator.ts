import type { HouseRules } from "../../domain/house-rules.ts";
import type { GeneratedQuiz } from "../schemas/generated-quiz-schema.ts";

export type QuizGeneration = {
    readonly modelName: string;
    readonly quiz: GeneratedQuiz;
};

export type FocusRule = {
    readonly text: string;
    readonly sourceQuote: string;
    readonly missedPercentage: number;
    readonly mostPickedWrongOption: string | null;
};

export interface QuizGenerator {
    generate(houseRules: HouseRules, focus?: readonly FocusRule[]): Promise<QuizGeneration>;
}
