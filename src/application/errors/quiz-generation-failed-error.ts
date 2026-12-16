export const GenerationFailureKind = {
    TIMEOUT: "timeout",
    PROVIDER_ERROR: "provider error",
    SCHEMA_INVALID: "schema-invalid",
} as const;

export type GenerationFailureKind = (typeof GenerationFailureKind)[keyof typeof GenerationFailureKind];

export type GenerationFailure = {
    readonly modelName: string;
    readonly kind: GenerationFailureKind;
    readonly detail: string;
};

export class QuizGenerationFailedError extends Error {
    override readonly name = "QuizGenerationFailedError";
    readonly failures: readonly GenerationFailure[];

    constructor(failures: readonly GenerationFailure[]) {
        super(
            `Every model failed to generate a quiz: ${failures.map((failure) => QuizGenerationFailedError.describe(failure)).join("; ")}`,
        );
        this.failures = failures;
    }

    private static describe({ modelName, kind, detail }: GenerationFailure): string {
        return `${modelName}: ${kind} (${detail})`;
    }
}
