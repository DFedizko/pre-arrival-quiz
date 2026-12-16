import { createGroq } from "@ai-sdk/groq";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { MissingConfigurationError } from "../../application/errors/missing-configuration-error.ts";
import { AiSdkQuizGenerator } from "./ai-sdk-quiz-generator.ts";
import type { QuizModel } from "./quiz-model.ts";

type Environment = Readonly<Record<string, string | undefined>>;

const GROQ_API_KEY = "GROQ_API_KEY";
const OPENROUTER_API_KEY = "OPENROUTER_API_KEY";
const GROQ_PRIMARY_MODEL = "openai/gpt-oss-120b";
const GROQ_FALLBACK_MODEL = "qwen/qwen3.8-27b";
const OPENROUTER_MODEL = "z-ai/glm-5.3:free";
const PRIMARY_REASONING_EFFORT = "low";

const readKey = (env: Environment, name: string) => {
    const value = env[name]?.trim();
    if (!value) throw new MissingConfigurationError(name);
    return value;
};

export const createQuizModelChain = (env: Environment): readonly QuizModel[] => {
    const groq = createGroq({ apiKey: readKey(env, GROQ_API_KEY) });
    const openRouter = createOpenRouter({ apiKey: readKey(env, OPENROUTER_API_KEY) });
    return [
        {
            name: `groq/${GROQ_PRIMARY_MODEL}`,
            model: groq(GROQ_PRIMARY_MODEL),
            providerOptions: { groq: { reasoningEffort: PRIMARY_REASONING_EFFORT } },
        },
        { name: `groq/${GROQ_FALLBACK_MODEL}`, model: groq(GROQ_FALLBACK_MODEL) },
        { name: `openrouter/${OPENROUTER_MODEL}`, model: openRouter(OPENROUTER_MODEL) },
    ];
};

export const createQuizGenerator = (env: Environment) => new AiSdkQuizGenerator(createQuizModelChain(env));
