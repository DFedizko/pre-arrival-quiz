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
    readonly questions: readonly QuizQuestionOutput[];
};

export class GenerateQuiz {
    static readonly GENERATION_ATTEMPTS = 2;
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
            return this.toOutput(await this.createNextVersion(houseRules, buildingId, latest));
        } catch (error) {
            return this.toOutput(this.fallBackTo(latest, buildingId, error));
        }
    }

    private toOutput({ buildingId, version, houseRulesHash, questions }: Quiz): GenerateQuizOutput {
        return {
            buildingId,
            version,
            houseRulesHash,
            questions: questions.map(({ id, text, options, risk }) => ({
                id,
                text,
                options: options.map((option) => ({ id: option.id, text: option.text })),
                risk,
            })),
        };
    }

    private async createNextVersion(houseRules: HouseRules, buildingId: string, latest?: Quiz): Promise<Quiz> {
        const version = latest ? latest.version + 1 : Quiz.FIRST_VERSION;
        const quiz = await this.generateQuiz(houseRules, buildingId, version, GenerateQuiz.GENERATION_ATTEMPTS);
        await this.quizzes.save(quiz);
        return quiz;
    }

    private async generateQuiz(
        houseRules: HouseRules,
        buildingId: string,
        version: number,
        attemptsLeft: number,
    ): Promise<Quiz> {
        try {
            return await this.generateJudgedQuiz(houseRules, buildingId, version);
        } catch (error) {
            if (!(error instanceof NotEnoughQuestionsError) || attemptsLeft <= 1) throw error;
            return this.generateQuiz(houseRules, buildingId, version, attemptsLeft - 1);
        }
    }

    private async generateJudgedQuiz(houseRules: HouseRules, buildingId: string, version: number): Promise<Quiz> {
        const { modelName, quiz } = await this.generator.generate(houseRules);
        const candidates = quiz.questions;
        const { supportedIndexes } = await this.judge.judge({ houseRules, candidates, generatingModel: modelName });
        const supported = supportedIndexes.flatMap((index) => candidates[index] ?? []);
        return Quiz.create({ buildingId, version, houseRules, candidates: supported }).quiz;
    }

    private fallBackTo(latest: Quiz | undefined, buildingId: string, error: unknown): Quiz {
        if (!GenerateQuiz.FALLBACK_ERRORS.some((fallbackError) => error instanceof fallbackError)) throw error;
        if (!latest) throw new QuizUnavailableError(buildingId, { cause: error });
        return latest;
    }
}
