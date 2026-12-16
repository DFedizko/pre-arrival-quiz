import { GROUNDING, type GroundingFailure } from "../../domain/grounding-check.ts";
import type { Quiz } from "../../domain/quiz.ts";

export const QUIZ_VALIDATION = {
    VALID: "valid",
    MALFORMED: "malformed",
    NOT_ENOUGH_QUESTIONS: "not-enough-questions",
} as const;

export const REJECTION_REASONS = {
    INVALID_SHAPE: "invalid-shape",
    QUOTE_TOO_SHORT: GROUNDING.QUOTE_TOO_SHORT,
    QUOTE_NOT_FOUND: GROUNDING.QUOTE_NOT_FOUND,
} as const;

export type RejectionReason = typeof REJECTION_REASONS.INVALID_SHAPE | GroundingFailure;

export type RejectedQuestion = {
    readonly index: number;
    readonly reason: RejectionReason;
    readonly details: string;
};

export type ValidQuiz = {
    readonly outcome: typeof QUIZ_VALIDATION.VALID;
    readonly quiz: Quiz;
    readonly rejected: readonly RejectedQuestion[];
};

export type MalformedQuiz = {
    readonly outcome: typeof QUIZ_VALIDATION.MALFORMED;
    readonly details: string;
};

export type NotEnoughQuestions = {
    readonly outcome: typeof QUIZ_VALIDATION.NOT_ENOUGH_QUESTIONS;
    readonly validCount: number;
    readonly rejected: readonly RejectedQuestion[];
};

export type GeneratedQuizValidation = ValidQuiz | MalformedQuiz | NotEnoughQuestions;
