import * as api from "./api.js";
import { byId, el, showAlert, withBusy } from "./dom.js";
import { describeError } from "./messages.js";
import { renderRisk } from "./notice.js";

const describeVersion = (version) =>
    version === null
        ? "No quiz yet. Guests can't start until one is generated."
        : `Version ${version} is live for guests.`;

const renderOption = (option) => el("li", { text: option.text });

const renderQuestion = (question) =>
    el("li", { class: "quiz-question" }, [
        el("div", { class: "quiz-question__head" }, [
            el("p", { class: "quiz-question__text", text: question.text }),
            renderRisk(question.risk),
        ]),
        el("ul", { class: "quiz-question__options" }, question.options.map(renderOption)),
    ]);

const renderQuiz = (section, quiz) => {
    section.querySelector(".building-quiz__status").textContent =
        `Version ${quiz.version} is live for guests. Written by ${quiz.generatedBy}, checked by ${quiz.judgedBy}.`;
    section.querySelector(".building-quiz__button").textContent = "Refresh quiz";
    section.querySelector(".building-quiz__questions").replaceChildren(
        el("p", {
            class: "hint",
            text: "In risk order, lowest first: the last questions weigh most in the score.",
        }),
        el("ol", { class: "quiz-questions" }, quiz.questions.map(renderQuestion)),
    );
};

const refresh = async (section, buildingId) => {
    const alert = section.querySelector(".alert");
    showAlert(alert, null);
    const button = section.querySelector(".building-quiz__button");
    const status = section.querySelector(".building-quiz__status");
    const previous = status.textContent;
    status.textContent = "Reading the house rules and writing questions. This can take a few seconds…";
    await withBusy(button, async () => {
        try {
            renderQuiz(section, await api.refreshQuiz(buildingId));
        } catch (error) {
            status.textContent = previous;
            showAlert(alert, describeError(error));
        }
    });
};

const renderBuilding = (building, version) => {
    const titleId = `${building.id}-title`;
    const section = el("section", { class: "building-quiz", "aria-labelledby": titleId }, [
        el("div", { class: "building-quiz__head" }, [
            el("div", {}, [
                el("h2", { id: titleId, text: building.name }),
                el("p", { class: "building-quiz__status", "aria-live": "polite", text: describeVersion(version) }),
            ]),
            el("button", {
                class: "button building-quiz__button",
                type: "button",
                text: version === null ? "Generate quiz" : "Show and refresh quiz",
            }),
        ]),
        el("p", { class: "alert", role: "alert", hidden: true }),
        el("div", { class: "building-quiz__questions" }),
    ]);
    section.querySelector("button").addEventListener("click", () => refresh(section, building.id));
    return section;
};

const loadVersion = async (building) => {
    const report = await api.getMostMissed(building.id);
    return renderBuilding(building, report.quizVersion);
};

const start = async () => {
    try {
        const { buildings } = await api.listBuildings();
        byId("building-quizzes").replaceChildren(...(await Promise.all(buildings.map(loadVersion))));
    } catch (error) {
        showAlert(byId("admin-alert"), describeError(error));
    }
};

await start();
