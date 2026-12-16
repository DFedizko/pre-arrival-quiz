import { Attempt } from "../../domain/attempt.ts";
import type { QuestionOption } from "../../domain/question.ts";
import type { Quiz } from "../../domain/quiz.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { AttemptRepository } from "../ports/attempt-repository.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";
import type { GenerateQuiz } from "./generate-quiz.ts";

export type StartAttemptInput = {
    readonly buildingId: string;
    readonly guestReference: string;
};

export type AttemptQuestionOutput = {
    readonly id: string;
    readonly text: string;
    readonly options: readonly QuestionOption[];
    readonly multipleAnswer: boolean;
};

export type StartAttemptOutput = {
    readonly attemptId: string;
    readonly buildingId: string;
    readonly quizVersion: number;
    readonly attemptNumber: number;
    readonly questions: readonly AttemptQuestionOutput[];
};

export class StartAttempt {
    constructor(
        private readonly generateQuiz: GenerateQuiz,
        private readonly quizzes: QuizRepository,
        private readonly attempts: AttemptRepository,
        private readonly now = () => new Date(),
    ) {}

    async execute({ buildingId, guestReference }: StartAttemptInput): Promise<StartAttemptOutput> {
        const { version } = await this.generateQuiz.execute({ buildingId });
        const quiz = await this.quizzes.find({ buildingId, version });
        if (!quiz) throw new QuizUnavailableError(buildingId);
        const started = await this.attempts.findByGuest({ buildingId, version }, guestReference);
        const attempt =
            started.find(({ number }) => number === Attempt.FIRST_NUMBER) ??
            (await this.startFirstAttempt(quiz, guestReference));
        return {
            attemptId: attempt.id,
            buildingId,
            quizVersion: version,
            attemptNumber: attempt.number,
            questions: quiz.questions
                .filter(({ id }) => attempt.questionIds.includes(id))
                .map(({ id, text, options, isMultipleAnswer }) => ({
                    id,
                    text,
                    options,
                    multipleAnswer: isMultipleAnswer,
                })),
        };
    }

    private async startFirstAttempt(quiz: Quiz, guestReference: string): Promise<Attempt> {
        const attempt = Attempt.create(quiz, guestReference, this.now());
        await this.attempts.save(attempt);
        return attempt;
    }
}
