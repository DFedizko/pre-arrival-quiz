export class QuizUnavailableError extends Error {
    override readonly name = "QuizUnavailableError";

    constructor(
        readonly buildingId: string,
        options?: ErrorOptions,
    ) {
        super(`No quiz available yet for building ${buildingId}`, options);
    }
}
