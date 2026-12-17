import { ApiError } from "./api.js";
import { el, withBusy } from "./dom.js";
import { describeError } from "./messages.js";

const STATUS_CONFLICT = 409;
const STATUS_UNAVAILABLE = 503;
const NOT_ENOUGH_GUESTS = "NotEnoughFirstAttemptsError";
const NO_COMMON_MISTAKES = "NoCommonMistakesError";
const FULL_PERCENTAGE = 100;

const requestPastMistakes = async (buildingId) => {
    const path = `/buildings/${encodeURIComponent(buildingId)}/quiz/past-mistakes`;
    const response = await fetch(path, { method: "POST" }).catch(() => {
        throw new ApiError(0, "network");
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new ApiError(response.status, body.error ?? response.statusText), { body });
    return body;
};

const countFirstAttempts = (report) => Math.max(0, ...report.questions.map((question) => question.firstAttempts));

const describeGuests = (count, version) => {
    if (count === 0) return `No guest has taken version ${version} yet.`;
    if (count === 1) return `1 guest has taken version ${version} so far.`;
    return `${count} guests have taken version ${version} so far.`;
};

const renderProgress = ({ firstAttempts, minimum, error }) =>
    el("div", { class: "guest-progress" }, [
        el("p", { class: "guest-progress__count", text: `${firstAttempts} of ${minimum} guests` }),
        el("div", { class: "guest-progress__track", role: "presentation" }, [
            el("span", {
                class: "guest-progress__fill",
                style: `width: ${(Math.min(firstAttempts, minimum) / minimum) * FULL_PERCENTAGE}%`,
            }),
        ]),
        el("p", { class: "hint", text: `${error}. The button comes back once they have answered.` }),
    ]);

const renderGoodNews = (message) =>
    el("div", { class: "good-news" }, [
        el("p", { class: "good-news__title", text: "Nothing to reinforce" }),
        el("p", { text: `${message}. Guests get the same rules right, so the current version stays live.` }),
    ]);

const renderCoveredRule = (rule) =>
    el("li", { class: rule.covered ? "focus-rule focus-rule--covered" : "focus-rule" }, [
        el("span", { class: "focus-rule__mark", text: rule.covered ? "Asked again" : "Not asked" }),
        el("p", { class: "focus-rule__text", text: rule.text }),
        el("p", { class: "hint", text: `Missed by ${rule.missedPercentage}% of first-time guests` }),
    ]);

const renderCoverage = ({ version, coverage }) =>
    el("div", { class: "coverage" }, [
        el("p", {
            class: "coverage__title",
            text: `Version ${version} asks again about ${coverage.covered} of the ${coverage.total} rules guests missed most.`,
        }),
        el("ul", { class: "coverage__rules" }, coverage.rules.map(renderCoveredRule)),
    ]);

const describeFailure = (error) =>
    error?.status === STATUS_UNAVAILABLE
        ? "The new version couldn't be written right now. The current version stays live for guests. Try again in a minute."
        : describeError(error);

const renderFailure = (error) => el("p", { class: "alert", role: "alert", text: describeFailure(error) });

const isConflict = (error, reason) => error?.status === STATUS_CONFLICT && error.body?.reason === reason;

const renderOutcome = (error) => {
    if (isConflict(error, NOT_ENOUGH_GUESTS)) return { view: renderProgress(error.body), blocked: true };
    if (isConflict(error, NO_COMMON_MISTAKES)) return { view: renderGoodNews(error.body.error), blocked: false };
    return { view: renderFailure(error), blocked: false };
};

const generate = async (panel, buildingId, showQuiz) => {
    const button = panel.querySelector(".mistakes__button");
    const result = panel.querySelector(".mistakes__result");
    result.replaceChildren(el("p", { class: "hint", text: "Reading what guests missed and writing new questions…" }));
    let blocked = false;
    await withBusy(button, async () => {
        try {
            const quiz = await requestPastMistakes(buildingId);
            showQuiz(quiz);
            panel.querySelector(".mistakes__guests").textContent = describeGuests(0, quiz.version);
            result.replaceChildren(renderCoverage(quiz));
        } catch (error) {
            const outcome = renderOutcome(error);
            blocked = outcome.blocked;
            result.replaceChildren(outcome.view);
        }
    });
    button.disabled = blocked;
};

export const renderMistakesPanel = (building, report, showQuiz) => {
    const hasQuiz = report.quizVersion !== null;
    const panel = el("div", { class: "mistakes" }, [
        el("div", { class: "mistakes__intro" }, [
            el("h3", { text: "Reinforce what guests miss" }),
            el("p", {
                class: "hint",
                text: hasQuiz
                    ? "Writes a new version that asks again, in new words, about the rules first-time guests got wrong most."
                    : "Available once the building has a quiz and guests have taken it.",
            }),
            hasQuiz &&
                el("p", {
                    class: "hint mistakes__guests",
                    text: describeGuests(countFirstAttempts(report), report.quizVersion),
                }),
        ]),
        el("button", {
            class: "button button--quiet mistakes__button",
            type: "button",
            text: "New version focused on past mistakes",
            disabled: !hasQuiz,
        }),
        el("div", { class: "mistakes__result", "aria-live": "polite" }),
    ]);
    panel.querySelector("button").addEventListener("click", () => generate(panel, building.id, showQuiz));
    return panel;
};
