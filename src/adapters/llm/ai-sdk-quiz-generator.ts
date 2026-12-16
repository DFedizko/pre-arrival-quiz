import { generateText, NoObjectGeneratedError, Output } from "ai";
import {
    type GenerationFailure,
    GenerationFailureKind,
    QuizGenerationFailedError,
} from "../../application/errors/quiz-generation-failed-error.ts";
import type { QuizGeneration, QuizGenerator } from "../../application/ports/quiz-generator.ts";
import { generatedQuizSchema } from "../../application/schemas/generated-quiz-schema.ts";
import type { HouseRules } from "../../domain/house-rules.ts";
import { GENERATE_QUIZ_INSTRUCTIONS, renderGenerateQuizPrompt } from "./prompts/generate-quiz-prompt.ts";
import type { QuizModel } from "./quiz-model.ts";

type ChainState = {
    readonly generation?: QuizGeneration;
    readonly failures: readonly GenerationFailure[];
};

export class AiSdkQuizGenerator implements QuizGenerator {
    static readonly GENERATION_TIMEOUT_MS = 30_000;
    static readonly MAX_OUTPUT_TOKENS = 4_096;
    static readonly MAX_RETRIES = 0;

    private readonly models: readonly QuizModel[];
    private readonly timeoutMs: number;

    constructor(models: readonly QuizModel[], timeoutMs = AiSdkQuizGenerator.GENERATION_TIMEOUT_MS) {
        this.models = models;
        this.timeoutMs = timeoutMs;
    }

    async generate(houseRules: HouseRules): Promise<QuizGeneration> {
        const { generation, failures } = await this.models.reduce<Promise<ChainState>>(
            async (previous, model) => this.tryUnlessDone(await previous, model, houseRules),
            Promise.resolve({ failures: [] }),
        );
        if (generation === undefined) throw new QuizGenerationFailedError(failures);
        return generation;
    }

    private async tryUnlessDone(state: ChainState, model: QuizModel, houseRules: HouseRules): Promise<ChainState> {
        if (state.generation !== undefined) return state;
        const signal = AbortSignal.timeout(this.timeoutMs);
        try {
            return { ...state, generation: await this.askModel(model, houseRules, signal) };
        } catch (error) {
            return { failures: [...state.failures, this.describeFailure(model, error, signal)] };
        }
    }

    private async askModel(model: QuizModel, houseRules: HouseRules, signal: AbortSignal): Promise<QuizGeneration> {
        const { output } = await generateText({
            model: model.model,
            instructions: GENERATE_QUIZ_INSTRUCTIONS,
            prompt: renderGenerateQuizPrompt(houseRules.content),
            output: Output.object({ schema: generatedQuizSchema }),
            maxOutputTokens: AiSdkQuizGenerator.MAX_OUTPUT_TOKENS,
            maxRetries: AiSdkQuizGenerator.MAX_RETRIES,
            abortSignal: signal,
            providerOptions: model.providerOptions,
        });
        return { modelName: model.name, quiz: output };
    }

    private describeFailure(model: QuizModel, error: unknown, signal: AbortSignal): GenerationFailure {
        const detail = error instanceof Error ? error.message : String(error);
        return { modelName: model.name, kind: this.classifyFailure(error, signal), detail };
    }

    private classifyFailure(error: unknown, signal: AbortSignal): GenerationFailureKind {
        if (signal.aborted) return GenerationFailureKind.TIMEOUT;
        if (NoObjectGeneratedError.isInstance(error)) return GenerationFailureKind.SCHEMA_INVALID;
        return GenerationFailureKind.PROVIDER_ERROR;
    }
}
