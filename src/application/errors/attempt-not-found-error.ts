export class AttemptNotFoundError extends Error {
    override readonly name = "AttemptNotFoundError";

    constructor(readonly attemptId: string) {
        super(`Unknown attempt: ${attemptId}`);
    }
}
