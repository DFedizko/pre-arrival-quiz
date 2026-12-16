import { DomainError } from "./domain-error.ts";

export type RejectedCandidate = {
    readonly index: number;
    readonly reason: string;
};

export class NotEnoughQuestionsError extends DomainError {
    override readonly name = "NotEnoughQuestionsError";

    constructor(
        readonly validCount: number,
        readonly rejected: readonly RejectedCandidate[],
    ) {
        super(`Only ${validCount} valid questions, too few for a quiz`);
    }
}
