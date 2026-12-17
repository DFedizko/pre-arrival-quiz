import { NotEnoughQuestionsError } from "../../domain/errors/not-enough-questions-error.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import { type MissedRule, PastMistakes } from "../../domain/past-mistakes.ts";
import { Quiz, type RulesCoverage } from "../../domain/quiz.ts";
import { QuizStrategy } from "../../domain/quiz-strategy.ts";
import { HouseRulesUnavailableError } from "../errors/house-rules-unavailable-error.ts";
import { QuestionJudgingFailedError } from "../errors/question-judging-failed-error.ts";
import { QuizGenerationFailedError } from "../errors/quiz-generation-failed-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { BuildingCatalog } from "../ports/building-catalog.ts";
import type { HouseRulesSource } from "../ports/house-rules-source.ts";
import type { MostMissedReportQuery } from "../ports/most-missed-report-query.ts";
import type { QuestionJudge } from "../ports/question-judge.ts";
import type { QuizGenerator } from "../ports/quiz-generator.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";
import type { GenerateQuizOutput } from "./generate-quiz.ts";

export type GenerateQuizFromPastMistakesInput = {
    readonly buildingId: string;
};

export type GenerateQuizFromPastMistakesOutput = GenerateQuizOutput & {
    readonly coverage: RulesCoverage;
};

export class GenerateQuizFromPastMistakes {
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
        const stats = await this.report.countFirstAttempts({ buildingId, version: latest.version });
        const rules = PastMistakes.create(stats).rulesToReinforce();
        try {
            const houseRules = await this.houseRulesSource.fetch(building.houseRulesUrl);
            const quiz = await this.createQuiz(houseRules, rules, buildingId, latest.version + 1);
            await this.quizzes.save(quiz);
            return { ...this.toOutput(quiz), coverage: quiz.coverageOf(rules) };
        } catch (error) {
            if (!GenerateQuizFromPastMistakes.FAILURE_ERRORS.some((failure) => error instanceof failure)) throw error;
            throw new QuizUnavailableError(buildingId, { cause: error });
        }
    }

    private async createQuiz(
        houseRules: HouseRules,
        rules: readonly MissedRule[],
        buildingId: string,
        version: number,
        canRetry = true,
    ): Promise<Quiz> {
        const { modelName, quiz } = await this.generator.generate(houseRules, rules);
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
            return this.createQuiz(houseRules, rules, buildingId, version, false);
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
}
