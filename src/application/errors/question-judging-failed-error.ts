export class QuestionJudgingFailedError extends Error {
    override readonly name = "QuestionJudgingFailedError";
    readonly failures: readonly string[];

    constructor(failures: readonly string[]) {
        super(`No judge model could check the questions: ${failures.join("; ")}`);
        this.failures = failures;
    }
}
