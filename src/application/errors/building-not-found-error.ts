export class BuildingNotFoundError extends Error {
    override readonly name = "BuildingNotFoundError";
    readonly buildingId: string;

    constructor(buildingId: string) {
        super(`Unknown building: ${buildingId}`);
        this.buildingId = buildingId;
    }
}
