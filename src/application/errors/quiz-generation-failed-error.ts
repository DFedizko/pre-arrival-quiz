export class QuizGenerationFailedError extends Error {
    override readonly name = "QuizGenerationFailedError";
    readonly failures: readonly string[];

    constructor(failures: readonly string[]) {
        super(`Every model failed to generate a quiz: ${failures.join("; ")}`);
        this.failures = failures;
    }
}
