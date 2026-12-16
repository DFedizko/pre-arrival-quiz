import { BuildingNotFoundError } from "../../../../../src/application/errors/building-not-found-error.ts";
import type { BuildingCatalog } from "../../../../../src/application/ports/building-catalog.ts";
import type { Building } from "../../../../../src/domain/building.ts";

export class StubBuildingCatalog implements BuildingCatalog {
    constructor(private readonly buildings: readonly Building[]) {}

    async find(buildingId: string): Promise<Building> {
        const building = this.buildings.find((candidate) => candidate.id === buildingId);
        if (!building) throw new BuildingNotFoundError(buildingId);
        return building;
    }

    async list(): Promise<readonly Building[]> {
        return this.buildings;
    }
}
