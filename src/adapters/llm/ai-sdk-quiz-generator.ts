import { groq } from "@ai-sdk/groq";
import { openrouter } from "@openrouter/ai-sdk-provider";
import { defaultSettingsMiddleware, generateText, type LanguageModel, Output, wrapLanguageModel } from "ai";
import { QuizGenerationFailedError } from "../../application/errors/quiz-generation-failed-error.ts";
import type { QuizGeneration, QuizGenerator } from "../../application/ports/quiz-generator.ts";
import { generatedQuizSchema } from "../../application/schemas/generated-quiz-schema.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import { GENERATE_QUIZ_INSTRUCTIONS, renderGenerateQuizPrompt } from "./prompts/generate-quiz-prompt.ts";

export class AiSdkQuizGenerator implements QuizGenerator {
    static readonly TIMEOUT_MS = 30_000;
    static readonly MAX_OUTPUT_TOKENS = 4_096;
    static readonly MAX_RETRIES = 0;
    static readonly DEFAULT_MODELS: readonly LanguageModel[] = [
        wrapLanguageModel({
            model: groq("openai/gpt-oss-120b"),
            middleware: defaultSettingsMiddleware({
                settings: { providerOptions: { groq: { reasoningEffort: "low" } } },
            }),
        }),
        groq("qwen/qwen3.8-27b"),
        openrouter("z-ai/glm-5.3:free"),
    ];

    private readonly models: readonly LanguageModel[];

    constructor(models: readonly LanguageModel[] = AiSdkQuizGenerator.DEFAULT_MODELS) {
        this.models = models;
    }

    static nameOf(model: LanguageModel): string {
        return typeof model === "string" ? model : `${model.provider}/${model.modelId}`;
    }

    generate(houseRules: HouseRules): Promise<QuizGeneration> {
        return this.tryModel(0, houseRules, []);
    }

    private async tryModel(index: number, houseRules: HouseRules, failures: string[]): Promise<QuizGeneration> {
        const model = this.models[index];
        if (!model) throw new QuizGenerationFailedError(failures);
        try {
            return await this.askModel(model, houseRules);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            return this.tryModel(index + 1, houseRules, [
                ...failures,
                `${AiSdkQuizGenerator.nameOf(model)}: ${reason}`,
            ]);
        }
    }

    private async askModel(model: LanguageModel, houseRules: HouseRules): Promise<QuizGeneration> {
        const { output } = await generateText({
            model,
            instructions: GENERATE_QUIZ_INSTRUCTIONS,
            prompt: renderGenerateQuizPrompt(houseRules.content),
            output: Output.object({ schema: generatedQuizSchema }),
            maxOutputTokens: AiSdkQuizGenerator.MAX_OUTPUT_TOKENS,
            maxRetries: AiSdkQuizGenerator.MAX_RETRIES,
            abortSignal: AbortSignal.timeout(AiSdkQuizGenerator.TIMEOUT_MS),
        });
        return { modelName: AiSdkQuizGenerator.nameOf(model), quiz: output };
    }
}
