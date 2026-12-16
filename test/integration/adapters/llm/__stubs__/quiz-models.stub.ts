import { MockLanguageModelV4 } from "ai/test";
import type { QuizModel } from "../../../../../src/adapters/llm/quiz-model.ts";

type CallOptions = Parameters<MockLanguageModelV4["doGenerate"]>[0];
type GenerateResult = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;

const USAGE = {
    inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
    outputTokens: { total: 20, text: 20, reasoning: undefined },
};

const textResult = (text: string): GenerateResult => ({
    content: [{ type: "text", text }],
    finishReason: { unified: "stop", raw: undefined },
    usage: USAGE,
    warnings: [],
});

const waitForAbort = ({ abortSignal }: CallOptions) =>
    new Promise<never>((_, reject) => {
        abortSignal?.addEventListener("abort", () => reject(abortSignal.reason));
    });

export const answeringModel = (name: string, output: unknown): QuizModel & { model: MockLanguageModelV4 } => ({
    name,
    model: new MockLanguageModelV4({ modelId: name, doGenerate: textResult(JSON.stringify(output)) }),
});

export const hangingModel = (name: string): QuizModel => ({
    name,
    model: new MockLanguageModelV4({ modelId: name, doGenerate: waitForAbort }),
});

export const failingModel = (name: string, error: Error): QuizModel => ({
    name,
    model: new MockLanguageModelV4({
        modelId: name,
        doGenerate: async () => {
            throw error;
        },
    }),
});
