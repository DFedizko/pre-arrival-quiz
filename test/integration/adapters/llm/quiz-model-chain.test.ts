import { describe, expect, it } from "vitest";
import { AiSdkQuizGenerator } from "../../../../src/adapters/llm/ai-sdk-quiz-generator.ts";
import { createQuizGenerator, createQuizModelChain } from "../../../../src/adapters/llm/quiz-model-chain.ts";
import { MissingConfigurationError } from "../../../../src/application/errors/missing-configuration-error.ts";

const ENV = { GROQ_API_KEY: "test-groq-key", OPENROUTER_API_KEY: "test-openrouter-key" };

describe("quiz model chain", () => {
    it("orders Groq gpt-oss, Groq Qwen, then OpenRouter GLM", () => {
        const chain = createQuizModelChain(ENV);

        expect(chain.map((model) => model.name)).toEqual([
            "groq/openai/gpt-oss-120b",
            "groq/qwen/qwen3.8-27b",
            "openrouter/z-ai/glm-5.3:free",
        ]);
    });

    it("asks gpt-oss for low reasoning effort", () => {
        const [primary] = createQuizModelChain(ENV);

        expect(primary?.providerOptions).toEqual({ groq: { reasoningEffort: "low" } });
    });

    it.each(["GROQ_API_KEY", "OPENROUTER_API_KEY"])("fails clearly when %s is missing", (name) => {
        const env = { ...ENV, [name]: undefined };

        expect(() => createQuizModelChain(env)).toThrow(new MissingConfigurationError(name));
    });

    it("treats a blank key as missing", () => {
        expect(() => createQuizModelChain({ ...ENV, GROQ_API_KEY: "  " })).toThrow(MissingConfigurationError);
    });

    it("builds a generator over the chain", () => {
        expect(createQuizGenerator(ENV)).toBeInstanceOf(AiSdkQuizGenerator);
    });
});
