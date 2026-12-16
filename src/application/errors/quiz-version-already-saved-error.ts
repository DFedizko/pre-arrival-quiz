export class QuizVersionAlreadySavedError extends Error {
    override readonly name = "QuizVersionAlreadySavedError";
    readonly buildingId: string;
    readonly version: number;

    constructor(buildingId: string, version: number, options?: ErrorOptions) {
        super(`Quiz version ${version} of building ${buildingId} is already saved`, options);
        this.buildingId = buildingId;
        this.version = version;
    }
}
