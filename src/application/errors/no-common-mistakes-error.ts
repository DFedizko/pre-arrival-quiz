export class NoCommonMistakesError extends Error {
    override readonly name = "NoCommonMistakesError";

    constructor(readonly minimumMissedPercentage: number) {
        super("No rule was missed by enough guests: the current quiz is working");
    }
}
