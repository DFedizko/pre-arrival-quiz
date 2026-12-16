export class AttemptAlreadySubmittedError extends Error {
    override readonly name = "AttemptAlreadySubmittedError";

    constructor(readonly attemptId: string) {
        super(`Attempt ${attemptId} is already submitted`);
    }
}
