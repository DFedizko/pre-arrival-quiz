import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { BuildingCatalogJsonAdapter } from "../../../../src/adapters/config/building-catalog-json-adapter.ts";
import { BuildingNotFoundError } from "../../../../src/application/errors/building-not-found-error.ts";

const GIST_URL = "https://gist.githubusercontent.com/DFedizko/296f2281c7063ee398ab667e6c1b46b0/raw";

const createdFiles: string[] = [];

const writeConfig = async (content: unknown) => {
    const path = join(tmpdir(), `buildings-${randomUUID()}.json`);
    createdFiles.push(path);
    await writeFile(path, JSON.stringify(content));
    return path;
};

afterEach(async () => {
    await Promise.all(createdFiles.splice(0).map((path) => rm(path, { force: true })));
});

describe("BuildingCatalogJsonAdapter", () => {
    it.each([
        ["harbor-lofts", "Harbor Lofts", `${GIST_URL}/house-rules-harbor-lofts.md`],
        ["pine-court", "Pine Court Residences", `${GIST_URL}/house-rules-pine-court.md`],
    ])("finds %s in the real config/buildings.json", async (id, name, houseRulesUrl) => {
        const building = await new BuildingCatalogJsonAdapter().find(id);

        expect(building).toEqual({ id, name, houseRulesUrl });
    });

    it("lists every building of the real config/buildings.json in file order", async () => {
        const buildings = await new BuildingCatalogJsonAdapter().list();

        expect(buildings.map(({ id }) => id)).toEqual(["harbor-lofts", "pine-court"]);
    });

    it("throws BuildingNotFoundError for an unknown building", async () => {
        const find = new BuildingCatalogJsonAdapter().find("nowhere-towers");

        await expect(find).rejects.toThrow(BuildingNotFoundError);
        await expect(find).rejects.toMatchObject({ buildingId: "nowhere-towers" });
    });

    it("reads the file once and keeps serving what it read", async () => {
        const building = { id: "elm-house", name: "Elm House", houseRulesUrl: "https://example.test/elm.md" };
        const path = await writeConfig([building]);
        const catalog = new BuildingCatalogJsonAdapter(path);
        await catalog.find(building.id);
        await rm(path);

        const found = await catalog.find(building.id);

        expect(found).toEqual(building);
    });

    it("rejects a config file that does not match the schema", async () => {
        const path = await writeConfig([{ id: "elm-house", name: "Elm House" }]);

        await expect(new BuildingCatalogJsonAdapter(path).find("elm-house")).rejects.toThrow(/houseRulesUrl/);
    });
});
