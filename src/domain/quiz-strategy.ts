export const QuizStrategy = {
    FULL: "full",
    PAST_MISTAKES: "past-mistakes",
} as const;

export type QuizStrategy = (typeof QuizStrategy)[keyof typeof QuizStrategy];

export const QUIZ_STRATEGIES: readonly QuizStrategy[] = [QuizStrategy.FULL, QuizStrategy.PAST_MISTAKES];
