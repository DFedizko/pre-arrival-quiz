import { generateText, type LanguageModel, Output } from "ai";
import { QuestionJudgingFailedError } from "../../application/errors/question-judging-failed-error.ts";
import type { QuestionJudge, QuestionJudgement, QuestionsToJudge } from "../../application/ports/question-judge.ts";
import { type QuestionVerdicts, questionVerdictsSchema } from "../../application/schemas/question-verdicts-schema.ts";
import type { RejectedCandidate } from "../../domain/errors/not-enough-questions-error.ts";
import { AiSdkQuizGenerator } from "./ai-sdk-quiz-generator.ts";
import { capOutputTokens, GLM_5_3_FREE, GPT_OSS_120B, QWEN_3_8_27B_NO_THINKING } from "./models.ts";
import { JUDGE_QUESTIONS_INSTRUCTIONS, renderJudgeQuestionsPrompt } from "./prompts/judge-questions-prompt.ts";

export class AiSdkQuestionJudge implements QuestionJudge {
    static readonly TIMEOUT_MS = 30_000;
    static readonly NO_THINKING_OUTPUT_TOKENS = 900;
    static readonly REASONING_OUTPUT_TOKENS = 2_000;
    static readonly MAX_RETRIES = 0;
    static readonly MISSING_VERDICT = "The judge gave no verdict for this question";
    static readonly SKIPPED_GENERATOR = "generated the quiz";
    static readonly DEFAULT_MODELS: readonly LanguageModel[] = [
        capOutputTokens(QWEN_3_8_27B_NO_THINKING, AiSdkQuestionJudge.NO_THINKING_OUTPUT_TOKENS),
        capOutputTokens(GPT_OSS_120B, AiSdkQuestionJudge.REASONING_OUTPUT_TOKENS),
        capOutputTokens(GLM_5_3_FREE, AiSdkQuestionJudge.REASONING_OUTPUT_TOKENS),
    ];

    private readonly models: readonly LanguageModel[];

    constructor(models: readonly LanguageModel[] = AiSdkQuestionJudge.DEFAULT_MODELS) {
        this.models = models;
    }

    judge(questions: QuestionsToJudge): Promise<QuestionJudgement> {
        return this.tryModel(0, questions, []);
    }

    private async tryModel(index: number, questions: QuestionsToJudge, failures: string[]): Promise<QuestionJudgement> {
        const model = this.models[index];
        if (!model) throw new QuestionJudgingFailedError(failures);
        const modelName = AiSdkQuizGenerator.nameOf(model);
        if (modelName === questions.generatingModel) {
            return this.tryModel(index + 1, questions, [
                ...failures,
                `${modelName}: ${AiSdkQuestionJudge.SKIPPED_GENERATOR}`,
            ]);
        }
        try {
            return await this.askModel(model, questions);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            return this.tryModel(index + 1, questions, [...failures, `${modelName}: ${reason}`]);
        }
    }

    private async askModel(
        model: LanguageModel,
        { houseRules, candidates }: QuestionsToJudge,
    ): Promise<QuestionJudgement> {
        const { output } = await generateText({
            model,
            instructions: JUDGE_QUESTIONS_INSTRUCTIONS,
            prompt: renderJudgeQuestionsPrompt(houseRules.content, candidates),
            output: Output.object({ schema: questionVerdictsSchema }),
            maxRetries: AiSdkQuestionJudge.MAX_RETRIES,
            abortSignal: AbortSignal.timeout(AiSdkQuestionJudge.TIMEOUT_MS),
        });
        const rejected = candidates.flatMap((_, index) => this.rejectionOf(output, index));
        const rejectedIndexes = new Set(rejected.map((rejection) => rejection.index));
        return {
            modelName: AiSdkQuizGenerator.nameOf(model),
            supportedIndexes: candidates.flatMap((_, index) => (rejectedIndexes.has(index) ? [] : [index])),
            rejected,
        };
    }

    private rejectionOf({ verdicts }: QuestionVerdicts, index: number): RejectedCandidate[] {
        const ownVerdicts = verdicts.filter((verdict) => verdict.index === index);
        if (ownVerdicts.length === 0) return [{ index, reason: AiSdkQuestionJudge.MISSING_VERDICT }];
        const unsupported = ownVerdicts.find((verdict) => !verdict.supported);
        return unsupported ? [{ index, reason: unsupported.reason }] : [];
    }
}
