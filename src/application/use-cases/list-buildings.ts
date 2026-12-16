import type { BuildingCatalog } from "../ports/building-catalog.ts";

export type BuildingSummaryOutput = {
    readonly id: string;
    readonly name: string;
};

export type ListBuildingsOutput = {
    readonly buildings: readonly BuildingSummaryOutput[];
};

export class ListBuildings {
    constructor(private readonly buildings: BuildingCatalog) {}

    async execute(): Promise<ListBuildingsOutput> {
        const buildings = await this.buildings.list();
        return { buildings: buildings.map(({ id, name }) => ({ id, name })) };
    }
}
