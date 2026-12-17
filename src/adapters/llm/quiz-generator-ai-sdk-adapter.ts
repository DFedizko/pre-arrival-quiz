import { generateText, type LanguageModel, Output } from "ai";
import { QuizGenerationFailedError } from "../../application/errors/quiz-generation-failed-error.ts";
import type { FocusRule, QuizGeneration, QuizGenerator } from "../../application/ports/quiz-generator.ts";
import { generatedQuizSchema } from "../../application/schemas/generated-quiz-schema.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import { GLM_5_3_FREE, GPT_OSS_120B, QWEN_3_8_27B } from "./models.ts";
import { GENERATE_QUIZ_INSTRUCTIONS, renderGenerateQuizPrompt } from "./prompts/generate-quiz-prompt.ts";
import { PAST_MISTAKES_INSTRUCTIONS, renderPastMistakesPrompt } from "./prompts/generate-quiz-past-mistakes-prompt.ts";

export class QuizGeneratorAiSdkAdapter implements QuizGenerator {
    static readonly TIMEOUT_MS = 30_000;
    static readonly MAX_OUTPUT_TOKENS = 4_096;
    static readonly MAX_RETRIES = 0;
    static readonly FUNCTION_ID = "generate-quiz";
    static readonly PAST_MISTAKES_FUNCTION_ID = "generate-quiz-past-mistakes";
    static readonly TRACED_CONTEXT = { houseRulesUrl: true, houseRulesHash: true, fallbackHop: true } as const;
    static readonly DEFAULT_MODELS: readonly LanguageModel[] = [GPT_OSS_120B, QWEN_3_8_27B, GLM_5_3_FREE];

    constructor(private readonly models: readonly LanguageModel[] = QuizGeneratorAiSdkAdapter.DEFAULT_MODELS) {}

    static nameOf(model: LanguageModel): string {
        return typeof model === "string" ? model : `${model.provider}/${model.modelId}`;
    }

    static traceContext({ sourceUrl, contentHash }: HouseRules, fallbackHop: number) {
        return { houseRulesUrl: sourceUrl, houseRulesHash: contentHash, fallbackHop };
    }

    generate(houseRules: HouseRules, focus: readonly FocusRule[] = []): Promise<QuizGeneration> {
        return this.tryModel(0, houseRules, focus, []);
    }

    private async tryModel(
        index: number,
        houseRules: HouseRules,
        focus: readonly FocusRule[],
        failures: string[],
    ): Promise<QuizGeneration> {
        const model = this.models[index];
        if (!model) throw new QuizGenerationFailedError(failures);
        try {
            return await this.askModel(model, houseRules, focus, index);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            return this.tryModel(index + 1, houseRules, focus, [
                ...failures,
                `${QuizGeneratorAiSdkAdapter.nameOf(model)}: ${reason}`,
            ]);
        }
    }

    private async askModel(
        model: LanguageModel,
        houseRules: HouseRules,
        focus: readonly FocusRule[],
        index: number,
    ): Promise<QuizGeneration> {
        const { instructions, prompt, functionId } = this.writeRequest(houseRules, focus);
        const { output } = await generateText({
            model,
            instructions,
            prompt,
            output: Output.object({ schema: generatedQuizSchema }),
            maxOutputTokens: QuizGeneratorAiSdkAdapter.MAX_OUTPUT_TOKENS,
            maxRetries: QuizGeneratorAiSdkAdapter.MAX_RETRIES,
            abortSignal: AbortSignal.timeout(QuizGeneratorAiSdkAdapter.TIMEOUT_MS),
            runtimeContext: QuizGeneratorAiSdkAdapter.traceContext(houseRules, index),
            telemetry: {
                functionId,
                includeRuntimeContext: QuizGeneratorAiSdkAdapter.TRACED_CONTEXT,
            },
        });
        return { modelName: QuizGeneratorAiSdkAdapter.nameOf(model), quiz: output };
    }

    private writeRequest(houseRules: HouseRules, focus: readonly FocusRule[]) {
        if (focus.length === 0) {
            return {
                instructions: GENERATE_QUIZ_INSTRUCTIONS,
                prompt: renderGenerateQuizPrompt(houseRules.content),
                functionId: QuizGeneratorAiSdkAdapter.FUNCTION_ID,
            };
        }
        return {
            instructions: PAST_MISTAKES_INSTRUCTIONS,
            prompt: renderPastMistakesPrompt(houseRules.content, focus),
            functionId: QuizGeneratorAiSdkAdapter.PAST_MISTAKES_FUNCTION_ID,
        };
    }
}
