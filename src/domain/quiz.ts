import { DomainError } from "./domain-error.ts";
import { FinalScore, type WeightedScore } from "./final-score.ts";
import type { Question } from "./question.ts";
import { QuizWeights } from "./quiz-weights.ts";

export type QuizProps = {
    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly questions: readonly Question[];
};

export type QuizAnswers = ReadonlyMap<string, readonly string[]>;

export class Quiz {
    static readonly MIN_QUESTIONS = 5;
    static readonly MAX_QUESTIONS = 8;
    static readonly FIRST_VERSION = 1;

    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly questions: readonly Question[];
    readonly weights: readonly number[];

    constructor(props: QuizProps) {
        this.buildingId = props.buildingId;
        this.version = props.version;
        this.houseRulesHash = props.houseRulesHash;
        this.questions = Object.freeze([...props.questions]);
        this.assertNotBlank(this.buildingId, "building id");
        this.assertNotBlank(this.houseRulesHash, "house-rules hash");
        this.assertPositiveVersion();
        this.assertQuestionCount();
        this.assertUniqueQuestionIds();
        this.weights = Object.freeze(QuizWeights.forQuestionCount(this.questions.length));
        Object.freeze(this);
    }

    scoreAnswers(answers: QuizAnswers): FinalScore {
        this.assertKnownQuestionIds([...answers.keys()]);
        return FinalScore.fromWeightedScores(
            this.questions.map((question, index) => this.weighAnswer(answers, question, index)),
        );
    }

    private assertNotBlank(value: string, field: string): void {
        if (value.trim().length === 0) {
            throw new DomainError(`A quiz ${field} must not be empty`);
        }
    }

    private assertPositiveVersion(): void {
        if (!Number.isInteger(this.version) || this.version < Quiz.FIRST_VERSION) {
            throw new DomainError(`A quiz version is a positive integer, got ${this.version}`);
        }
    }

    private assertQuestionCount(): void {
        const count = this.questions.length;
        if (count < Quiz.MIN_QUESTIONS || count > Quiz.MAX_QUESTIONS) {
            throw new DomainError(`A quiz has ${Quiz.MIN_QUESTIONS} to ${Quiz.MAX_QUESTIONS} questions, got ${count}`);
        }
    }

    private assertUniqueQuestionIds(): void {
        if (this.questionIds().size !== this.questions.length) {
            throw new DomainError("Question ids must be unique within a quiz");
        }
    }

    private questionIds(): ReadonlySet<string> {
        return new Set(this.questions.map((question) => question.id));
    }

    private assertKnownQuestionIds(ids: readonly string[]): void {
        const questionIds = this.questionIds();
        const unknownId = ids.find((id) => !questionIds.has(id));
        if (unknownId !== undefined) {
            throw new DomainError(`Unknown question id: ${unknownId}`);
        }
    }

    private weighAnswer(answers: QuizAnswers, question: Question, index: number): WeightedScore {
        return { weight: QuizWeights.weightAt(index), score: question.score(answers.get(question.id) ?? []) };
    }
}
