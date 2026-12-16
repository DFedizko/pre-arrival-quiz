import type { Building } from "../../domain/building.ts";

export interface BuildingCatalog {
    find(buildingId: string): Promise<Building>;
    list(): Promise<readonly Building[]>;
}
