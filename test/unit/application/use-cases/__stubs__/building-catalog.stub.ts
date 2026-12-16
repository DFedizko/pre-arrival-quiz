import { BuildingNotFoundError } from "../../../../../src/application/errors/building-not-found-error.ts";
import type { BuildingCatalog } from "../../../../../src/application/ports/building-catalog.ts";
import type { Building } from "../../../../../src/domain/building.ts";

export class StubBuildingCatalog implements BuildingCatalog {
    private readonly buildings: readonly Building[];

    constructor(buildings: readonly Building[]) {
        this.buildings = buildings;
    }

    async find(buildingId: string): Promise<Building> {
        const building = this.buildings.find((candidate) => candidate.id === buildingId);
        if (!building) throw new BuildingNotFoundError(buildingId);
        return building;
    }
}
