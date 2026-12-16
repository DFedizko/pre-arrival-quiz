import { DomainError } from "./domain-error.ts";

export class AnswersMismatchError extends DomainError {
    override readonly name = "AnswersMismatchError";

    constructor(
        readonly expectedQuestionIds: readonly string[],
        readonly answeredQuestionIds: readonly string[],
    ) {
        super("The answers must cover exactly the questions of the attempt");
    }
}
