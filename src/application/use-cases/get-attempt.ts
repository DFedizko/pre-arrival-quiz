import type { Attempt } from "../../domain/attempt.ts";
import { CombinedResult } from "../../domain/combined-result.ts";
import type { Quiz } from "../../domain/quiz.ts";
import { AttemptNotFoundError } from "../errors/attempt-not-found-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { AttemptRepository } from "../ports/attempt-repository.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";
import type { StartAttemptOutput } from "./start-attempt.ts";
import type { SubmitAttemptOutput } from "./submit-attempt.ts";

export type GetAttemptInput = {
    readonly attemptId: string;
};

export type GetAttemptOutput = StartAttemptOutput & {
    readonly result: SubmitAttemptOutput | undefined;
};

export class GetAttempt {
    constructor(
        private readonly quizzes: QuizRepository,
        private readonly attempts: AttemptRepository,
    ) {}

    async execute({ attemptId }: GetAttemptInput): Promise<GetAttemptOutput> {
        const attempt = await this.attempts.find(attemptId);
        if (!attempt) throw new AttemptNotFoundError(attemptId);
        const quiz = await this.quizzes.find(attempt.quiz);
        if (!quiz) throw new QuizUnavailableError(attempt.quiz.buildingId);
        return {
            attemptId,
            buildingId: attempt.quiz.buildingId,
            quizVersion: attempt.quiz.version,
            attemptNumber: attempt.number,
            questions: quiz.questions
                .filter(({ id }) => attempt.questionIds.includes(id))
                .map(({ id, text, options, isMultipleAnswer }) => ({
                    id,
                    text,
                    options,
                    multipleAnswer: isMultipleAnswer,
                })),
            result: await this.describeResult(attempt, quiz),
        };
    }

    private async describeResult(attempt: Attempt, quiz: Quiz): Promise<SubmitAttemptOutput | undefined> {
        if (!attempt.isSubmitted()) return undefined;
        const guestAttempts = await this.attempts.findByGuest(attempt.quiz, attempt.guestReference);
        const combined = CombinedResult.create(
            quiz,
            guestAttempts.filter(({ number }) => number <= attempt.number),
        );
        return {
            attemptId: attempt.id,
            attemptNumber: attempt.number,
            score: attempt.result.score,
            percentage: attempt.result.percentage,
            combinedPercentage: combined.percentage,
            passed: combined.passed,
            missedQuestions: combined.missedQuestions.map(({ id, text, sourceQuote }) => ({ id, text, sourceQuote })),
        };
    }
}
