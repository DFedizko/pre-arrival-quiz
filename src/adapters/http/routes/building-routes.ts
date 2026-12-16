import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type { ListBuildings } from "../../../application/use-cases/list-buildings.ts";

export type BuildingRoutesOptions = {
    readonly listBuildings: ListBuildings;
};

export const buildingRoutes: FastifyPluginAsyncZod<BuildingRoutesOptions> = async (app, { listBuildings }) => {
    app.get("/buildings", async () => listBuildings.execute());
};
