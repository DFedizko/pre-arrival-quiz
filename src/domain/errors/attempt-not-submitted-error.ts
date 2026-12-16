import { DomainError } from "./domain-error.ts";

export class AttemptNotSubmittedError extends DomainError {
    override readonly name = "AttemptNotSubmittedError";

    constructor(readonly attemptId: string) {
        super(`Attempt ${attemptId} is not submitted yet`);
    }
}
