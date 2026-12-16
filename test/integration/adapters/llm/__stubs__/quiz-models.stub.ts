import { MockLanguageModelV4 } from "ai/test";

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

export const answeringModel = (modelId: string, output: unknown) =>
    new MockLanguageModelV4({ modelId, doGenerate: textResult(JSON.stringify(output)) });

export const hangingModel = (modelId: string) => new MockLanguageModelV4({ modelId, doGenerate: waitForAbort });

export const failingModel = (modelId: string, error: Error) =>
    new MockLanguageModelV4({
        modelId,
        doGenerate: async () => {
            throw error;
        },
    });
