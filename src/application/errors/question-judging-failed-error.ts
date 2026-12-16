export class QuestionJudgingFailedError extends Error {
    override readonly name = "QuestionJudgingFailedError";

    constructor(readonly failures: readonly string[]) {
        super(`No judge model could check the questions: ${failures.join("; ")}`);
    }
}
