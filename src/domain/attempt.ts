import { randomUUID } from "node:crypto";
import { AnswersMismatchError } from "./errors/answers-mismatch-error.ts";
import { AttemptLimitReachedError } from "./errors/attempt-limit-reached-error.ts";
import { AttemptNotSubmittedError } from "./errors/attempt-not-submitted-error.ts";
import { DomainError } from "./errors/domain-error.ts";
import { NothingToRetakeError } from "./errors/nothing-to-retake-error.ts";
import { FinalScore, type WeightedScore } from "./final-score.ts";
import { Question } from "./question.ts";
import type { Quiz, QuizAnswers, QuizReference } from "./quiz.ts";
import { QuizWeights } from "./quiz-weights.ts";

export type AttemptAnswer = {
    readonly questionId: string;
    readonly optionIds: readonly string[];
    readonly points: number;
};

export type AttemptResult = {
    readonly answers: readonly AttemptAnswer[];
    readonly score: number;
    readonly percentage: number;
    readonly submittedAt: Date;
};

export type SubmittedAttempt = Attempt & { readonly result: AttemptResult };

type ScoredAnswer = AttemptAnswer & { readonly weight: number };

export class Attempt {
    static readonly FIRST_NUMBER = 1;
    static readonly MAX_ATTEMPTS = 3;

    constructor(
        readonly id: string,
        readonly guestReference: string,
        readonly quiz: QuizReference,
        readonly number: number,
        readonly questionIds: readonly string[],
        readonly startedAt: Date,
        readonly result?: AttemptResult,
    ) {
        this.assertGuestReference();
        this.assertNumber();
        this.assertQuestionIds();
        Object.freeze(this.questionIds);
        Object.freeze(this);
    }

    static create({ buildingId, version, questions }: Quiz, guestReference: string, startedAt: Date): Attempt {
        const questionIds = questions.map(({ id }) => id);
        return new Attempt(
            randomUUID(),
            guestReference,
            { buildingId, version },
            Attempt.FIRST_NUMBER,
            questionIds,
            startedAt,
        );
    }

    submit(quiz: Quiz, answers: QuizAnswers, submittedAt: Date): SubmittedAttempt {
        if (this.isSubmitted()) return this;
        this.assertSameQuiz(quiz);
        this.assertAnswersCoverQuestions(answers);
        const scored = this.questionIds.map((questionId) => this.scoreAnswer(quiz, questionId, answers));
        const { value, percentage } = FinalScore.create(
            scored.map(({ weight, points }): WeightedScore => ({ weight, score: points })),
        );
        const result = {
            answers: Object.freeze(
                scored.map(({ questionId, optionIds, points }) => ({ questionId, optionIds, points })),
            ),
            score: value,
            percentage,
            submittedAt,
        };
        const submitted = new Attempt(
            this.id,
            this.guestReference,
            this.quiz,
            this.number,
            this.questionIds,
            this.startedAt,
            result,
        );
        return submitted as SubmittedAttempt;
    }

    isSubmitted(): this is SubmittedAttempt {
        return this.result !== undefined;
    }

    retake(startedAt: Date): Attempt {
        if (!this.isSubmitted()) throw new AttemptNotSubmittedError(this.id);
        if (this.number >= Attempt.MAX_ATTEMPTS) throw new AttemptLimitReachedError(Attempt.MAX_ATTEMPTS);
        const missed = this.result.answers.filter(({ points }) => points < Question.MAX_POINTS);
        if (missed.length === 0) throw new NothingToRetakeError(this.id);
        const questionIds = missed.map(({ questionId }) => questionId);
        return new Attempt(randomUUID(), this.guestReference, this.quiz, this.number + 1, questionIds, startedAt);
    }

    private assertGuestReference(): void {
        if (this.guestReference.trim().length === 0) {
            throw new DomainError("An attempt guest reference must not be empty");
        }
    }

    private assertNumber(): void {
        if (
            !Number.isInteger(this.number) ||
            this.number < Attempt.FIRST_NUMBER ||
            this.number > Attempt.MAX_ATTEMPTS
        ) {
            throw new DomainError(`An attempt number is 1 to ${Attempt.MAX_ATTEMPTS}, got ${this.number}`);
        }
    }

    private assertQuestionIds(): void {
        if (this.questionIds.length === 0 || new Set(this.questionIds).size !== this.questionIds.length) {
            throw new DomainError("An attempt needs at least one question, each only once");
        }
    }

    private assertSameQuiz({ buildingId, version }: Quiz): void {
        if (buildingId !== this.quiz.buildingId || version !== this.quiz.version) {
            throw new DomainError(`Attempt ${this.id} belongs to another quiz version`);
        }
    }

    private assertAnswersCoverQuestions(answers: QuizAnswers): void {
        const answered = [...answers.keys()];
        const covers =
            answered.length === this.questionIds.length && answered.every((id) => this.questionIds.includes(id));
        if (!covers) throw new AnswersMismatchError(this.questionIds, answered);
    }

    private scoreAnswer(quiz: Quiz, questionId: string, answers: QuizAnswers): ScoredAnswer {
        const index = quiz.questions.findIndex(({ id }) => id === questionId);
        const question = quiz.questions[index];
        if (!question) throw new DomainError(`Unknown question id: ${questionId}`);
        const optionIds = [...new Set(answers.get(questionId))];
        return { questionId, optionIds, points: question.score(optionIds), weight: QuizWeights.weightAt(index) };
    }
}
