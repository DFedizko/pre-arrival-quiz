import type { RejectedCandidate } from "../../domain/errors/not-enough-questions-error.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import type { QuestionCandidate } from "../../domain/quiz.ts";

export type QuestionsToJudge = {
    readonly houseRules: HouseRules;
    readonly candidates: readonly QuestionCandidate[];
    readonly generatingModel: string;
};

export type QuestionJudgement = {
    readonly modelName: string;
    readonly supportedIndexes: readonly number[];
    readonly rejected: readonly RejectedCandidate[];
};

export interface QuestionJudge {
    judge(questions: QuestionsToJudge): Promise<QuestionJudgement>;
}
