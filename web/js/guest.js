import * as api from "./api.js";
import { byId, el, show, showAlert, withBusy } from "./dom.js";
import { clearDraft, loadDraft, saveDraft } from "./guest-draft.js";
import { collectAnswers, countAnswered, markUnanswered, renderQuestions, restoreAnswers } from "./guest-quiz.js";
import { renderResult } from "./guest-result.js";
import { describeError, describeSendError, isAlreadySubmitted } from "./messages.js";

const ATTEMPT_PARAM = "attempt";
const STORAGE_KEY = "pre-arrival-quiz.attempt";
const DEFAULT_TITLE = "House rules";
const ATTEMPT_NOT_FOUND = "We couldn't find that quiz any more. Start again with your booking reference.";
const DRAFT_RESTORED = "We restored the answers you had already marked.";
const NOT_FOUND = 404;

const views = { start: byId("start-view"), quiz: byId("quiz-view"), result: byId("result-view") };
const state = { attempt: null, buildings: [] };

const showView = (name) => {
    Object.entries(views).forEach(([key, view]) => show(view, key === name));
};

const rememberAttempt = (attemptId) => {
    const url = new URL(window.location.href);
    if (attemptId) url.searchParams.set(ATTEMPT_PARAM, attemptId);
    else url.searchParams.delete(ATTEMPT_PARAM);
    window.history.replaceState(null, "", url);
    if (attemptId) localStorage.setItem(STORAGE_KEY, attemptId);
    else localStorage.removeItem(STORAGE_KEY);
};

const storedAttemptId = () =>
    new URL(window.location.href).searchParams.get(ATTEMPT_PARAM) ?? localStorage.getItem(STORAGE_KEY);

const buildingName = (buildingId) => state.buildings.find(({ id }) => id === buildingId)?.name ?? buildingId;

const setBuildingName = (buildingId) => {
    byId("building-name").textContent = buildingId ? buildingName(buildingId) : DEFAULT_TITLE;
};

const focusHeading = (id) => byId(id)?.focus();

const updateAnsweredCount = () => {
    const questions = state.attempt.questions;
    const answers = collectAnswers(byId("quiz-form"), questions);
    byId("answered-count").textContent = `${countAnswered(answers)} of ${questions.length} answered`;
    if (countAnswered(answers) === questions.length) showAlert(byId("quiz-alert"), null);
};

const restoreDraft = (attempt) => {
    const draft = loadDraft(localStorage, attempt.attemptId, attempt.questions);
    restoreAnswers(byId("quiz-form"), draft);
    showAlert(byId("draft-notice"), draft.length > 0 ? DRAFT_RESTORED : null);
};

const keepDraft = () => {
    saveDraft(localStorage, state.attempt.attemptId, collectAnswers(byId("quiz-form"), state.attempt.questions));
};

const clearMarkOn = (event) => {
    event.target.closest(".question")?.classList.remove("question--unanswered");
};

const pointTo = (question) => {
    question.scrollIntoView({ block: "start" });
    question.querySelector("input").focus({ preventScroll: true });
};

const describeQuiz = (attempt) =>
    attempt.attemptNumber > 1
        ? `Only the ${attempt.questions.length} questions you missed. Change any answer until you send them.`
        : `${attempt.questions.length} questions. Pick what you think is right; you can change any answer until you send them.`;

const openQuiz = (attempt) => {
    state.attempt = attempt;
    rememberAttempt(attempt.attemptId);
    setBuildingName(attempt.buildingId);
    byId("quiz-title").textContent =
        attempt.attemptNumber > 1 ? "Missed questions, once more" : "How this building works";
    byId("quiz-lead").textContent = describeQuiz(attempt);
    renderQuestions(byId("question-list"), attempt.questions);
    restoreDraft(attempt);
    showAlert(byId("quiz-alert"), null);
    updateAnsweredCount();
    showView("quiz");
    focusHeading("quiz-title");
};

const openResult = (attempt) => {
    state.attempt = attempt;
    clearDraft(localStorage, attempt.attemptId);
    rememberAttempt(attempt.attemptId);
    setBuildingName(attempt.buildingId);
    renderResult(byId("result-content"), attempt, { onRetake: retake, onRestart: restart });
    showAlert(byId("result-alert"), null);
    showView("result");
    focusHeading("result-title");
};

const openAttempt = (attempt) => (attempt.result ? openResult(attempt) : openQuiz(attempt));

const restart = () => {
    state.attempt = null;
    rememberAttempt(null);
    setBuildingName(null);
    byId("start-form").reset();
    showView("start");
    focusHeading("start-title");
};

const CONFLICT = 409;

const explainRetakeError = (button, error) => {
    const message = el("p", { class: "alert alert--calm", role: "alert", text: describeError(error) });
    if (error.status === CONFLICT) button.replaceWith(message);
    else showAlert(byId("result-alert"), message.textContent);
};

const retake = async (event) => {
    const button = event.currentTarget;
    await withBusy(button, async () => {
        try {
            openQuiz(await api.startRetake(state.attempt.attemptId));
        } catch (error) {
            explainRetakeError(button, error);
        }
    });
};

const startQuiz = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const buildingId = form.elements.building?.value;
    const guestReference = form.elements.guestReference.value.trim();
    if (!buildingId || !guestReference) {
        showAlert(byId("start-alert"), "Choose your building and enter your booking reference.");
        return;
    }
    showAlert(byId("start-alert"), null);
    await withBusy(byId("start-button"), async () => {
        try {
            const started = await api.startAttempt(buildingId, guestReference);
            openAttempt(await api.getAttempt(started.attemptId));
        } catch (error) {
            showAlert(byId("start-alert"), describeError(error, "That building isn't available. Choose another one."));
        }
    });
};

const sendAnswers = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const answers = collectAnswers(form, state.attempt.questions);
    const unanswered = markUnanswered(form, answers);
    if (unanswered) {
        const left = answers.length - countAnswered(answers);
        showAlert(
            byId("quiz-alert"),
            left === 1
                ? "1 question is still open. It's marked above."
                : `${left} questions are still open. They're marked above.`,
        );
        pointTo(unanswered);
        return;
    }
    await withBusy(byId("send-button"), () => deliverAnswers(state.attempt.attemptId, answers));
};

const deliverAnswers = async (attemptId, answers) => {
    try {
        const notice = await submitOrRecover(attemptId, answers);
        openResult(await api.getAttempt(attemptId));
        showAlert(byId("result-alert"), notice);
    } catch (error) {
        saveDraft(localStorage, attemptId, answers);
        showAlert(byId("quiz-alert"), describeSendError(error));
    }
};

const submitOrRecover = async (attemptId, answers) => {
    try {
        await api.submitAttempt(attemptId, answers);
        return null;
    } catch (error) {
        if (isAlreadySubmitted(error)) return describeError(error);
        throw error;
    }
};

const renderBuildingOption = (building, index) =>
    el("label", { class: "building-choice__option" }, [
        el("input", { type: "radio", name: "building", value: building.id, required: true, checked: index === 0 }),
        el("span", { text: building.name }),
    ]);

const loadBuildings = async () => {
    try {
        const { buildings } = await api.listBuildings();
        state.buildings = buildings;
        byId("building-options").replaceChildren(...buildings.map(renderBuildingOption));
    } catch (error) {
        showAlert(byId("start-alert"), describeError(error));
    }
};

const resume = async () => {
    const attemptId = storedAttemptId();
    if (!attemptId) return;
    try {
        openAttempt(await api.getAttempt(attemptId));
    } catch (error) {
        if (error.status === NOT_FOUND) clearDraft(localStorage, attemptId);
        rememberAttempt(null);
        showAlert(byId("start-alert"), describeError(error, ATTEMPT_NOT_FOUND));
    }
};

byId("start-form").addEventListener("submit", startQuiz);
byId("quiz-form").addEventListener("submit", sendAnswers);
byId("quiz-form").addEventListener("change", keepDraft);
byId("quiz-form").addEventListener("change", updateAnsweredCount);
byId("quiz-form").addEventListener("change", clearMarkOn);
await loadBuildings();
await resume();
