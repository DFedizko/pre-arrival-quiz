export class QuizVersionAlreadySavedError extends Error {
    override readonly name = "QuizVersionAlreadySavedError";

    constructor(
        readonly buildingId: string,
        readonly version: number,
        options?: ErrorOptions,
    ) {
        super(`Quiz version ${version} of building ${buildingId} is already saved`, options);
    }
}
