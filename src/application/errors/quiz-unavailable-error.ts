export class QuizUnavailableError extends Error {
    override readonly name = "QuizUnavailableError";
    readonly buildingId: string;

    constructor(buildingId: string, options?: ErrorOptions) {
        super(`No quiz available yet for building ${buildingId}`, options);
        this.buildingId = buildingId;
    }
}
