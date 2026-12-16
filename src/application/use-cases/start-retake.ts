import { AttemptNotFoundError } from "../errors/attempt-not-found-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { AttemptRepository } from "../ports/attempt-repository.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";
import type { StartAttemptOutput } from "./start-attempt.ts";

export type StartRetakeInput = {
    readonly attemptId: string;
};

export type StartRetakeOutput = StartAttemptOutput;

export class StartRetake {
    constructor(
        private readonly quizzes: QuizRepository,
        private readonly attempts: AttemptRepository,
        private readonly now = () => new Date(),
    ) {}

    async execute({ attemptId }: StartRetakeInput): Promise<StartRetakeOutput> {
        const attempt = await this.attempts.find(attemptId);
        if (!attempt) throw new AttemptNotFoundError(attemptId);
        const guestAttempts = await this.attempts.findByGuest(attempt.quiz, attempt.guestReference);
        const latest = guestAttempts.reduce((last, next) => (next.number > last.number ? next : last), attempt);
        const quiz = await this.quizzes.find(latest.quiz);
        if (!quiz) throw new QuizUnavailableError(latest.quiz.buildingId);
        const retake = latest.retake(this.now());
        await this.attempts.save(retake);
        return {
            attemptId: retake.id,
            buildingId: retake.quiz.buildingId,
            quizVersion: retake.quiz.version,
            attemptNumber: retake.number,
            questions: quiz.questions
                .filter(({ id }) => retake.questionIds.includes(id))
                .map(({ id, text, options, isMultipleAnswer }) => ({
                    id,
                    text,
                    options,
                    multipleAnswer: isMultipleAnswer,
                })),
        };
    }
}
