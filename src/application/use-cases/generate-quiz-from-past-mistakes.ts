import { FinalScore } from "../../domain/final-score.ts";
import { NotEnoughQuestionsError } from "../../domain/errors/not-enough-questions-error.ts";
import { HouseRules } from "../../domain/house-rules.ts";
import { Quiz } from "../../domain/quiz.ts";
import { QuizStrategy } from "../../domain/quiz-strategy.ts";
import { HouseRulesUnavailableError } from "../errors/house-rules-unavailable-error.ts";
import { NoCommonMistakesError } from "../errors/no-common-mistakes-error.ts";
import { NotEnoughFirstAttemptsError } from "../errors/not-enough-first-attempts-error.ts";
import { QuestionJudgingFailedError } from "../errors/question-judging-failed-error.ts";
import { QuizGenerationFailedError } from "../errors/quiz-generation-failed-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { BuildingCatalog } from "../ports/building-catalog.ts";
import type { HouseRulesSource } from "../ports/house-rules-source.ts";
import type { MostMissedReportQuery, QuestionMissStats } from "../ports/most-missed-report-query.ts";
import type { QuestionJudge } from "../ports/question-judge.ts";
import type { FocusRule, QuizGenerator } from "../ports/quiz-generator.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";
import type { GenerateQuizOutput } from "./generate-quiz.ts";

export type GenerateQuizFromPastMistakesInput = {
    readonly buildingId: string;
};

export type FocusRuleCoverage = FocusRule & {
    readonly covered: boolean;
};

export type FocusCoverage = {
    readonly covered: number;
    readonly total: number;
    readonly rules: readonly FocusRuleCoverage[];
};

export type GenerateQuizFromPastMistakesOutput = GenerateQuizOutput & {
    readonly coverage: FocusCoverage;
};

export class GenerateQuizFromPastMistakes {
    static readonly MIN_FIRST_ATTEMPTS = 5;
    static readonly MIN_MISSED_PERCENTAGE = 30;
    static readonly MAX_FOCUS_RULES = 5;
    static readonly FAILURE_ERRORS = [
        HouseRulesUnavailableError,
        QuizGenerationFailedError,
        QuestionJudgingFailedError,
        NotEnoughQuestionsError,
    ];

    constructor(
        private readonly buildings: BuildingCatalog,
        private readonly houseRulesSource: HouseRulesSource,
        private readonly generator: QuizGenerator,
        private readonly judge: QuestionJudge,
        private readonly quizzes: QuizRepository,
        private readonly report: MostMissedReportQuery,
    ) {}

    async execute({ buildingId }: GenerateQuizFromPastMistakesInput): Promise<GenerateQuizFromPastMistakesOutput> {
        const building = await this.buildings.find(buildingId);
        const latest = await this.quizzes.findLatest(buildingId);
        if (!latest) throw new QuizUnavailableError(buildingId);
        const focus = await this.pickFocus(latest);
        try {
            const houseRules = await this.houseRulesSource.fetch(building.houseRulesUrl);
            const quiz = await this.createQuiz(houseRules, focus, buildingId, latest.version + 1);
            await this.quizzes.save(quiz);
            return { ...this.toOutput(quiz), coverage: this.measureCoverage(quiz, focus) };
        } catch (error) {
            if (!GenerateQuizFromPastMistakes.FAILURE_ERRORS.some((failure) => error instanceof failure)) throw error;
            throw new QuizUnavailableError(buildingId, { cause: error });
        }
    }

    private async pickFocus({ buildingId, version }: Quiz): Promise<readonly FocusRule[]> {
        const stats = await this.report.countFirstAttempts({ buildingId, version });
        const firstAttempts = Math.max(0, ...stats.map((row) => row.firstAttempts));
        if (firstAttempts < GenerateQuizFromPastMistakes.MIN_FIRST_ATTEMPTS) {
            throw new NotEnoughFirstAttemptsError(firstAttempts, GenerateQuizFromPastMistakes.MIN_FIRST_ATTEMPTS);
        }
        const focus = stats
            .map((row) => this.toFocusRule(row))
            .filter(({ missedPercentage }) => missedPercentage >= GenerateQuizFromPastMistakes.MIN_MISSED_PERCENTAGE)
            .toSorted((first, second) => second.missedPercentage - first.missedPercentage)
            .slice(0, GenerateQuizFromPastMistakes.MAX_FOCUS_RULES);
        if (focus.length === 0) throw new NoCommonMistakesError(GenerateQuizFromPastMistakes.MIN_MISSED_PERCENTAGE);
        return focus;
    }

    private toFocusRule({ text, sourceQuote, missedCount, firstAttempts, mostPickedWrongOption }: QuestionMissStats) {
        const exact = (missedCount / firstAttempts) * FinalScore.FULL_PERCENTAGE;
        return {
            text,
            sourceQuote,
            missedPercentage: Math.round(exact * FinalScore.ROUNDING_FACTOR) / FinalScore.ROUNDING_FACTOR,
            mostPickedWrongOption: mostPickedWrongOption?.text ?? null,
        };
    }

    private async createQuiz(
        houseRules: HouseRules,
        focus: readonly FocusRule[],
        buildingId: string,
        version: number,
        canRetry = true,
    ): Promise<Quiz> {
        const { modelName, quiz } = await this.generator.generate(houseRules, focus);
        const judgement = await this.judge.judge({
            houseRules,
            candidates: quiz.questions,
            generatingModel: modelName,
        });
        const candidates = judgement.supportedIndexes.flatMap((index) => quiz.questions[index] ?? []);
        const models = { generatedBy: modelName, judgedBy: judgement.modelName };
        const strategy = QuizStrategy.PAST_MISTAKES;
        try {
            return Quiz.create({ buildingId, version, houseRules, ...models, candidates, strategy }).quiz;
        } catch (error) {
            if (!canRetry || !(error instanceof NotEnoughQuestionsError)) throw error;
            return this.createQuiz(houseRules, focus, buildingId, version, false);
        }
    }

    private toOutput({
        buildingId,
        version,
        houseRulesHash,
        generatedBy,
        judgedBy,
        strategy,
        questions,
    }: Quiz): GenerateQuizOutput {
        return {
            buildingId,
            version,
            houseRulesHash,
            generatedBy,
            judgedBy,
            strategy,
            questions: questions.map(({ id, text, options, risk }) => ({ id, text, options, risk })),
        };
    }

    private measureCoverage({ questions }: Quiz, focus: readonly FocusRule[]): FocusCoverage {
        const rules = focus.map((rule) => ({
            ...rule,
            covered: questions.some(({ sourceQuote }) => HouseRules.quotesOverlap(sourceQuote, rule.sourceQuote)),
        }));
        return { covered: rules.filter(({ covered }) => covered).length, total: rules.length, rules };
    }
}
