export class QuizGenerationFailedError extends Error {
    override readonly name = "QuizGenerationFailedError";

    constructor(readonly failures: readonly string[]) {
        super(`Every model failed to generate a quiz: ${failures.join("; ")}`);
    }
}
