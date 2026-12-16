import { listBuildings } from "./api.js";
import { el } from "./dom.js";

export const fillBuildingPicker = async (select) => {
    const { buildings } = await listBuildings();
    select.replaceChildren(...buildings.map(({ id, name }) => el("option", { value: id, text: name })));
    return buildings;
};
