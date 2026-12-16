import * as api from "./api.js";
import { byId, show, showAlert, withBusy } from "./dom.js";
import { renderLookup } from "./desk-lookup.js";
import { describeReport, renderReport } from "./desk-report.js";
import { fillBuildingPicker } from "./building-picker.js";
import { describeError } from "./messages.js";

const LOOKUP_NOT_FOUND = "No guest quiz has that reference. Check it with the guest and try again.";
const state = { buildings: [] };

const buildingName = (buildingId) => state.buildings.find(({ id }) => id === buildingId)?.name ?? buildingId;

const loadReport = async () => {
    const buildingId = byId("report-building").value;
    showAlert(byId("report-alert"), null);
    byId("report-body").setAttribute("aria-busy", "true");
    try {
        const report = await api.getMostMissed(buildingId);
        byId("report-summary").textContent = describeReport(report);
        renderReport(byId("report-body"), report);
    } catch (error) {
        byId("report-body").replaceChildren();
        showAlert(byId("report-alert"), describeError(error));
    } finally {
        byId("report-body").removeAttribute("aria-busy");
    }
};

const lookUp = async (event) => {
    event.preventDefault();
    const attemptId = event.currentTarget.elements.attemptId.value.trim();
    byId("lookup-result").replaceChildren();
    if (!attemptId) {
        showAlert(byId("lookup-alert"), "Enter the guest's front desk reference.");
        return;
    }
    showAlert(byId("lookup-alert"), null);
    await withBusy(byId("lookup-button"), async () => {
        try {
            const attempt = await api.getAttempt(attemptId);
            renderLookup(byId("lookup-result"), attempt, buildingName(attempt.buildingId));
        } catch (error) {
            showAlert(byId("lookup-alert"), describeError(error, LOOKUP_NOT_FOUND));
        }
    });
};

const start = async () => {
    try {
        state.buildings = await fillBuildingPicker(byId("report-building"));
        await loadReport();
    } catch (error) {
        showAlert(byId("report-alert"), describeError(error));
    }
    show(byId("report-body"));
};

byId("report-building").addEventListener("change", loadReport);
byId("lookup-form").addEventListener("submit", lookUp);
await start();
