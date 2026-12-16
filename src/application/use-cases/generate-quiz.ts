import { NotEnoughQuestionsError } from "../../domain/errors/not-enough-questions-error.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import type { QuestionOption } from "../../domain/question.ts";
import type { QuestionRisk } from "../../domain/question-risk.ts";
import { Quiz } from "../../domain/quiz.ts";
import { HouseRulesUnavailableError } from "../errors/house-rules-unavailable-error.ts";
import { QuestionJudgingFailedError } from "../errors/question-judging-failed-error.ts";
import { QuizGenerationFailedError } from "../errors/quiz-generation-failed-error.ts";
import { QuizUnavailableError } from "../errors/quiz-unavailable-error.ts";
import type { BuildingCatalog } from "../ports/building-catalog.ts";
import type { HouseRulesSource } from "../ports/house-rules-source.ts";
import type { QuestionJudge } from "../ports/question-judge.ts";
import type { QuizGenerator } from "../ports/quiz-generator.ts";
import type { QuizRepository } from "../ports/quiz-repository.ts";

export type GenerateQuizInput = {
    readonly buildingId: string;
};

export type QuizQuestionOutput = {
    readonly id: string;
    readonly text: string;
    readonly options: readonly QuestionOption[];
    readonly risk: QuestionRisk;
};

export type GenerateQuizOutput = {
    readonly buildingId: string;
    readonly version: number;
    readonly houseRulesHash: string;
    readonly generatedBy: string;
    readonly judgedBy: string;
    readonly questions: readonly QuizQuestionOutput[];
};

export class GenerateQuiz {
    static readonly FALLBACK_ERRORS = [
        HouseRulesUnavailableError,
        QuizGenerationFailedError,
        QuestionJudgingFailedError,
        NotEnoughQuestionsError,
    ];

    private readonly buildings: BuildingCatalog;
    private readonly houseRulesSource: HouseRulesSource;
    private readonly generator: QuizGenerator;
    private readonly judge: QuestionJudge;
    private readonly quizzes: QuizRepository;

    constructor(
        buildings: BuildingCatalog,
        houseRulesSource: HouseRulesSource,
        generator: QuizGenerator,
        judge: QuestionJudge,
        quizzes: QuizRepository,
    ) {
        this.buildings = buildings;
        this.houseRulesSource = houseRulesSource;
        this.generator = generator;
        this.judge = judge;
        this.quizzes = quizzes;
    }

    async execute({ buildingId }: GenerateQuizInput): Promise<GenerateQuizOutput> {
        const building = await this.buildings.find(buildingId);
        const latest = await this.quizzes.findLatest(buildingId);
        try {
            const houseRules = await this.houseRulesSource.fetch(building.houseRulesUrl);
            if (latest?.houseRulesHash === houseRules.contentHash) return this.toOutput(latest);
            const quiz = await this.createQuiz(
                houseRules,
                buildingId,
                latest ? latest.version + 1 : Quiz.FIRST_VERSION,
            );
            await this.quizzes.save(quiz);
            return this.toOutput(quiz);
        } catch (error) {
            return this.toOutput(this.fallBackTo(latest, buildingId, error));
        }
    }

    private toOutput({
        buildingId,
        version,
        houseRulesHash,
        generatedBy,
        judgedBy,
        questions,
    }: Quiz): GenerateQuizOutput {
        return {
            buildingId,
            version,
            houseRulesHash,
            generatedBy,
            judgedBy,
            questions: questions.map(({ id, text, options, risk }) => ({ id, text, options, risk })),
        };
    }

    private async createQuiz(
        houseRules: HouseRules,
        buildingId: string,
        version: number,
        canRetry = true,
    ): Promise<Quiz> {
        const { modelName, quiz } = await this.generator.generate(houseRules);
        const judgement = await this.judge.judge({
            houseRules,
            candidates: quiz.questions,
            generatingModel: modelName,
        });
        const candidates = judgement.supportedIndexes.flatMap((index) => quiz.questions[index] ?? []);
        const models = { generatedBy: modelName, judgedBy: judgement.modelName };
        try {
            return Quiz.create({ buildingId, version, houseRules, ...models, candidates }).quiz;
        } catch (error) {
            if (!canRetry || !(error instanceof NotEnoughQuestionsError)) throw error;
            return this.createQuiz(houseRules, buildingId, version, false);
        }
    }

    private fallBackTo(latest: Quiz | undefined, buildingId: string, error: unknown): Quiz {
        if (!GenerateQuiz.FALLBACK_ERRORS.some((fallbackError) => error instanceof fallbackError)) throw error;
        if (!latest) throw new QuizUnavailableError(buildingId, { cause: error });
        return latest;
    }
}
