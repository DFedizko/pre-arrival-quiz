import { describe, expect, it } from "vitest";
import { ListBuildings } from "../../../../src/application/use-cases/list-buildings.ts";
import { StubBuildingCatalog } from "./__stubs__/building-catalog.stub.ts";

const HARBOR = { id: "harbor-lofts", name: "Harbor Lofts", houseRulesUrl: "https://example.test/harbor.md" };
const PINE = { id: "pine-court", name: "Pine Court Residences", houseRulesUrl: "https://example.test/pine.md" };

describe("ListBuildings", () => {
    it("lists every building's id and name in catalog order, without its house-rules URL", async () => {
        const useCase = new ListBuildings(new StubBuildingCatalog([HARBOR, PINE]));

        const output = await useCase.execute();

        expect(output).toEqual({
            buildings: [
                { id: "harbor-lofts", name: "Harbor Lofts" },
                { id: "pine-court", name: "Pine Court Residences" },
            ],
        });
    });
});
