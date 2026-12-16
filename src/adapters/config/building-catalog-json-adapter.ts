import { readFile } from "node:fs/promises";
import { BuildingNotFoundError } from "../../application/errors/building-not-found-error.ts";
import type { BuildingCatalog } from "../../application/ports/building-catalog.ts";
import { buildingsConfigSchema } from "../../application/schemas/buildings-config-schema.ts";
import type { Building } from "../../domain/building.ts";

export class BuildingCatalogJsonAdapter implements BuildingCatalog {
    static readonly DEFAULT_PATH = new URL("../../../config/buildings.json", import.meta.url);

    private readonly path: string | URL;
    private buildings: Promise<readonly Building[]> | undefined;

    constructor(path: string | URL = BuildingCatalogJsonAdapter.DEFAULT_PATH) {
        this.path = path;
    }

    async find(buildingId: string): Promise<Building> {
        this.buildings ??= this.readBuildings();
        const building = (await this.buildings).find((candidate) => candidate.id === buildingId);
        if (!building) throw new BuildingNotFoundError(buildingId);
        return building;
    }

    private async readBuildings(): Promise<readonly Building[]> {
        const content = await readFile(this.path, "utf8");
        return buildingsConfigSchema.parse(JSON.parse(content));
    }
}
