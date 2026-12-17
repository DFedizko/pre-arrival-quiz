import { DomainError } from "./errors/domain-error.ts";
import { FinalScore, type WeightedScore } from "./final-score.ts";
import { NotEnoughQuestionsError, type RejectedCandidate } from "./errors/not-enough-questions-error.ts";
import { HouseRules } from "./house-rules.ts";
import type { MissedRule } from "./past-mistakes.ts";
import { OptionShuffle } from "./option-shuffle.ts";
import { Question, type QuestionProps } from "./question.ts";
import { RISKS_LOW_TO_HIGH } from "./question-risk.ts";
import { QUIZ_STRATEGIES, QuizStrategy } from "./quiz-strategy.ts";
import { QuizWeights } from "./quiz-weights.ts";

export type QuizProps = {
    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly generatedBy: string;
    readonly judgedBy: string;
    readonly questions: readonly Question[];
    readonly strategy?: QuizStrategy;
};

export type QuizReference = {
    readonly buildingId: string;
    readonly version: number;
};

export type QuizAnswers = ReadonlyMap<string, readonly string[]>;

export type QuestionCandidate = Omit<QuestionProps, "id">;

export type QuizCandidates = {
    readonly buildingId: string;
    readonly version: number;
    readonly houseRules: HouseRules;
    readonly generatedBy: string;
    readonly judgedBy: string;
    readonly candidates: readonly QuestionCandidate[];
    readonly strategy?: QuizStrategy;
};

export type QuizCreation = {
    readonly quiz: Quiz;
    readonly rejected: readonly RejectedCandidate[];
};

export type RuleCoverage = MissedRule & {
    readonly covered: boolean;
};

export type RulesCoverage = {
    readonly covered: number;
    readonly total: number;
    readonly rules: readonly RuleCoverage[];
};

export class Quiz {
    static readonly MIN_QUESTIONS = 5;
    static readonly MAX_QUESTIONS = 8;
    static readonly FIRST_VERSION = 1;
    static readonly QUESTION_ID_PREFIX = "q";

    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly generatedBy: string;
    readonly judgedBy: string;
    readonly questions: readonly Question[];
    readonly strategy: QuizStrategy;
    readonly weights: readonly number[];

    constructor(props: QuizProps) {
        this.buildingId = props.buildingId;
        this.version = props.version;
        this.houseRulesHash = props.houseRulesHash;
        this.generatedBy = props.generatedBy;
        this.judgedBy = props.judgedBy;
        this.questions = Object.freeze([...props.questions]);
        this.strategy = props.strategy ?? QuizStrategy.FULL;
        this.assertNotBlank(this.buildingId, "building id");
        this.assertNotBlank(this.houseRulesHash, "house-rules hash");
        this.assertNotBlank(this.generatedBy, "generating model");
        this.assertNotBlank(this.judgedBy, "judging model");
        this.assertPositiveVersion();
        this.assertKnownStrategy();
        this.assertQuestionCount();
        this.assertUniqueQuestionIds();
        this.weights = Object.freeze(QuizWeights.forQuestionCount(this.questions.length));
        Object.freeze(this);
    }

    static create({ houseRules, candidates, ...identity }: QuizCandidates): QuizCreation {
        const reviews = candidates.map((candidate, index) => Quiz.reviewCandidate(candidate, index, houseRules));
        const accepted = reviews.filter((review) => review instanceof Question);
        const questions = Quiz.sortByRisk(
            accepted.map((question) => OptionShuffle.shuffle(question, houseRules.contentHash)),
        );
        const rejected = reviews.flatMap((review) => (review instanceof Question ? [] : [review]));
        if (questions.length < Quiz.MIN_QUESTIONS) throw new NotEnoughQuestionsError(questions.length, rejected);
        const quiz = new Quiz({ ...identity, houseRulesHash: houseRules.contentHash, questions });
        return { quiz, rejected };
    }

    private static sortByRisk(questions: readonly Question[]): readonly Question[] {
        return questions.toSorted(
            (first, second) => RISKS_LOW_TO_HIGH.indexOf(first.risk) - RISKS_LOW_TO_HIGH.indexOf(second.risk),
        );
    }

    private static reviewCandidate(
        candidate: QuestionCandidate,
        index: number,
        houseRules: HouseRules,
    ): Question | RejectedCandidate {
        if (!houseRules.supports(candidate.sourceQuote)) {
            return { index, reason: "Source quote not found in the house rules" };
        }
        try {
            return new Question({ id: `${Quiz.QUESTION_ID_PREFIX}${index + 1}`, ...candidate });
        } catch (error) {
            if (!(error instanceof DomainError)) throw error;
            return { index, reason: error.message };
        }
    }

    scoreAnswers(answers: QuizAnswers): FinalScore {
        this.assertKnownQuestionIds([...answers.keys()]);
        return FinalScore.create(this.questions.map((question, index) => this.weighAnswer(answers, question, index)));
    }

    coverageOf(missedRules: readonly MissedRule[]): RulesCoverage {
        const rules = missedRules.map((rule) => ({ ...rule, covered: this.asksAbout(rule) }));
        return { covered: rules.filter(({ covered }) => covered).length, total: rules.length, rules };
    }

    private asksAbout({ sourceQuote }: MissedRule): boolean {
        return this.questions.some((question) => HouseRules.quotesOverlap(question.sourceQuote, sourceQuote));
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

    private assertKnownStrategy(): void {
        if (!QUIZ_STRATEGIES.includes(this.strategy)) {
            throw new DomainError(`Unknown quiz strategy: ${this.strategy}`);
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
