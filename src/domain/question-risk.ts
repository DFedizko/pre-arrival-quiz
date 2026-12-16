export const QuestionRisk = {
    LOW: "low",
    MEDIUM: "medium",
    HIGH: "high",
} as const;

export type QuestionRisk = (typeof QuestionRisk)[keyof typeof QuestionRisk];

export const RISKS_LOW_TO_HIGH: readonly QuestionRisk[] = [QuestionRisk.LOW, QuestionRisk.MEDIUM, QuestionRisk.HIGH];
