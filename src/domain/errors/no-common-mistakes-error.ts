import { DomainError } from "./domain-error.ts";

export class NoCommonMistakesError extends DomainError {
    override readonly name = "NoCommonMistakesError";

    constructor(readonly minimumMissedPercentage: number) {
        super("No rule was missed by enough guests: the current quiz is working");
    }
}
