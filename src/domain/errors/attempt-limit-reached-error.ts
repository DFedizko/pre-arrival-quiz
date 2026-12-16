import { DomainError } from "./domain-error.ts";

export class AttemptLimitReachedError extends DomainError {
    override readonly name = "AttemptLimitReachedError";

    constructor(readonly maxAttempts: number) {
        super(`A guest has at most ${maxAttempts} attempts per quiz version`);
    }
}
