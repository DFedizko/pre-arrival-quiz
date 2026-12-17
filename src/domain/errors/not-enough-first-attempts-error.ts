import { DomainError } from "./domain-error.ts";

export class NotEnoughFirstAttemptsError extends DomainError {
    override readonly name = "NotEnoughFirstAttemptsError";

    constructor(
        readonly firstAttempts: number,
        readonly minimum: number,
    ) {
        super(NotEnoughFirstAttemptsError.describe(firstAttempts, minimum));
    }

    private static describe(firstAttempts: number, minimum: number): string {
        const missing = minimum - firstAttempts;
        const guests = missing === 1 ? "guest" : "guests";
        return `${missing} more ${guests} needed before generating from past mistakes (${firstAttempts} of ${minimum})`;
    }
}
