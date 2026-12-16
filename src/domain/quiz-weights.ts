import { DomainError } from "./domain-error.ts";

export class QuizWeights {
    static readonly FIRST_WEIGHT = 1;
    static readonly GROWTH_RATE = 1.1;
    static readonly MIN_QUESTIONS = 5;
    static readonly MAX_QUESTIONS = 8;

    static forQuestionCount(questionCount: number): readonly number[] {
        QuizWeights.assertQuestionCount(questionCount);
        return Array.from({ length: questionCount }, (_, index) => QuizWeights.weightAt(index));
    }

    static weightAt(questionIndex: number): number {
        return QuizWeights.FIRST_WEIGHT * QuizWeights.GROWTH_RATE ** questionIndex;
    }

    private static assertQuestionCount(questionCount: number): void {
        const isInRange =
            Number.isInteger(questionCount) &&
            questionCount >= QuizWeights.MIN_QUESTIONS &&
            questionCount <= QuizWeights.MAX_QUESTIONS;
        if (!isInRange) {
            throw new DomainError(
                `A quiz has ${QuizWeights.MIN_QUESTIONS} to ${QuizWeights.MAX_QUESTIONS} questions, got ${questionCount}`,
            );
        }
    }
}
