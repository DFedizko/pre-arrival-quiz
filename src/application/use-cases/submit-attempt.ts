import type { SubmittedAttempt } from "../../domain/attempt.ts";
import { CombinedResult } from "../../domain/combined-result.ts";
import { AttemptNotFoundError } from "../errors/attempt-not-found-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { AttemptRepository } from "../ports/attempt-repository.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";

export type SubmittedAnswer = {
    readonly questionId: string;
    readonly optionIds: readonly string[];
};

export type SubmitAttemptInput = {
    readonly attemptId: string;
    readonly answers: readonly SubmittedAnswer[];
};

export type MissedQuestionOutput = {
    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
};

export type SubmitAttemptOutput = {
    readonly attemptId: string;
    readonly attemptNumber: number;
    readonly score: number;
    readonly percentage: number;
    readonly combinedPercentage: number;
    readonly passed: boolean;
    readonly missedQuestions: readonly MissedQuestionOutput[];
};

export class SubmitAttempt {
    constructor(
        private readonly quizzes: QuizRepository,
        private readonly attempts: AttemptRepository,
        private readonly now = () => new Date(),
    ) {}

    async execute({ attemptId, answers }: SubmitAttemptInput): Promise<SubmitAttemptOutput> {
        const attempt = await this.attempts.find(attemptId);
        if (!attempt) throw new AttemptNotFoundError(attemptId);
        const quiz = await this.quizzes.find(attempt.quiz);
        if (!quiz) throw new QuizUnavailableError(attempt.quiz.buildingId);
        const answersByQuestion = new Map(answers.map(({ questionId, optionIds }) => [questionId, optionIds]));
        const submitted = attempt.submit(quiz, answersByQuestion, this.now());
        if (submitted !== attempt) await this.attempts.save(submitted);
        const guestAttempts = await this.attempts.findByGuest(submitted.quiz, submitted.guestReference);
        const combined = CombinedResult.create(
            quiz,
            guestAttempts.filter(({ number }) => number <= submitted.number),
        );
        return this.toOutput(submitted, combined);
    }

    private toOutput({ id, number, result }: SubmittedAttempt, combined: CombinedResult): SubmitAttemptOutput {
        return {
            attemptId: id,
            attemptNumber: number,
            score: result.score,
            percentage: result.percentage,
            combinedPercentage: combined.percentage,
            passed: combined.passed,
            missedQuestions: combined.missedQuestions.map(({ id: questionId, text, sourceQuote }) => ({
                id: questionId,
                text,
                sourceQuote,
            })),
        };
    }
}
