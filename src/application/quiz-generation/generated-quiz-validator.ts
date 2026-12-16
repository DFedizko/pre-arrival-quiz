import { z } from "zod";
import { GROUNDING, GroundingCheck } from "../../domain/grounding-check.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import { Question } from "../../domain/question.ts";
import { Quiz } from "../../domain/quiz.ts";
import { generatedQuestionSchema } from "./generated-quiz-schema.ts";
import {
    QUIZ_VALIDATION,
    REJECTION_REASONS,
    type GeneratedQuizValidation,
    type RejectedQuestion,
} from "./generated-quiz-validation.ts";

export type QuizTarget = {
    readonly houseRules: HouseRules;
    readonly buildingId: string;
    readonly version: number;
};

type QuestionReview = { readonly accepted: Question } | { readonly rejected: RejectedQuestion };

export class GeneratedQuizValidator {
    static readonly QUESTION_ID_PREFIX = "q";
    static readonly QUESTION_LIST_SCHEMA = z.object({
        questions: z.array(z.unknown()).max(Quiz.MAX_QUESTIONS),
    });

    validate(output: unknown, target: QuizTarget): GeneratedQuizValidation {
        const parsed = GeneratedQuizValidator.QUESTION_LIST_SCHEMA.safeParse(output);
        if (!parsed.success) {
            return { outcome: QUIZ_VALIDATION.MALFORMED, details: z.prettifyError(parsed.error) };
        }
        const grounding = new GroundingCheck(target.houseRules);
        const reviews = parsed.data.questions.map((candidate, index) =>
            this.reviewQuestion(candidate, index, grounding),
        );
        return this.buildQuiz(reviews, target);
    }

    private reviewQuestion(candidate: unknown, index: number, grounding: GroundingCheck): QuestionReview {
        const parsed = generatedQuestionSchema.safeParse(candidate);
        if (!parsed.success) {
            const details = z.prettifyError(parsed.error);
            return { rejected: { index, reason: REJECTION_REASONS.INVALID_SHAPE, details } };
        }
        const groundingResult = grounding.check(parsed.data.sourceQuote);
        if (groundingResult !== GROUNDING.GROUNDED) {
            const details = `Source quote not grounded: ${parsed.data.sourceQuote}`;
            return { rejected: { index, reason: groundingResult, details } };
        }
        const id = `${GeneratedQuizValidator.QUESTION_ID_PREFIX}${index + 1}`;
        return { accepted: new Question({ id, ...parsed.data }) };
    }

    private buildQuiz(reviews: readonly QuestionReview[], target: QuizTarget): GeneratedQuizValidation {
        const questions = reviews.flatMap((review) => ("accepted" in review ? [review.accepted] : []));
        const rejected = reviews.flatMap((review) => ("rejected" in review ? [review.rejected] : []));
        if (questions.length < Quiz.MIN_QUESTIONS) {
            return { outcome: QUIZ_VALIDATION.NOT_ENOUGH_QUESTIONS, validCount: questions.length, rejected };
        }
        const { buildingId, version, houseRules } = target;
        const quiz = new Quiz({ buildingId, version, houseRulesHash: houseRules.contentHash, questions });
        return { outcome: QUIZ_VALIDATION.VALID, quiz, rejected };
    }
}
