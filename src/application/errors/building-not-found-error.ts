export class BuildingNotFoundError extends Error {
    override readonly name = "BuildingNotFoundError";

    constructor(readonly buildingId: string) {
        super(`Unknown building: ${buildingId}`);
    }
}
