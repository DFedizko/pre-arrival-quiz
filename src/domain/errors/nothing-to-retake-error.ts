import { DomainError } from "./domain-error.ts";

export class NothingToRetakeError extends DomainError {
    override readonly name = "NothingToRetakeError";

    constructor(readonly attemptId: string) {
        super(`Attempt ${attemptId} has no missed question to retake`);
    }
}
