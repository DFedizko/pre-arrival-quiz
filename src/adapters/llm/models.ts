import { groq } from "@ai-sdk/groq";
import { openrouter } from "@openrouter/ai-sdk-provider";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

export const GPT_OSS_120B = wrapLanguageModel({
    model: groq("openai/gpt-oss-120b"),
    middleware: defaultSettingsMiddleware({
        settings: { providerOptions: { groq: { reasoningEffort: "low" } } },
    }),
});

export const QWEN_3_8_27B = groq("qwen/qwen3.8-27b");

export const QWEN_3_8_27B_NO_THINKING = wrapLanguageModel({
    model: QWEN_3_8_27B,
    middleware: defaultSettingsMiddleware({
        settings: { providerOptions: { groq: { reasoningEffort: "none" } } },
    }),
});

export const GLM_5_3_FREE = openrouter("z-ai/glm-5.3:free");

export const capOutputTokens = (model: Parameters<typeof wrapLanguageModel>[0]["model"], maxOutputTokens: number) =>
    wrapLanguageModel({ model, middleware: defaultSettingsMiddleware({ settings: { maxOutputTokens } }) });
