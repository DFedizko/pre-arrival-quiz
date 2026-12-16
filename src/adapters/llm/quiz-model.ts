import type { generateText, LanguageModel } from "ai";

type ProviderOptions = Parameters<typeof generateText>[0]["providerOptions"];

export type QuizModel = {
    readonly name: string;
    readonly model: LanguageModel;
    readonly providerOptions?: ProviderOptions;
};
