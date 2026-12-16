import { el } from "./dom.js";
import { renderNotice } from "./notice.js";

export const PASS_MARK = 80;
export const MAX_ATTEMPTS = 3;
const FULL = 100;

const formatPercent = (value) => `${Math.round(value)}%`;

const renderMeter = (percentage) =>
    el("div", { class: "meter" }, [
        el(
            "div",
            {
                class: "meter__track",
                role: "img",
                "aria-label": `${formatPercent(percentage)} right; the mark is ${PASS_MARK}%`,
            },
            [
                el("span", { class: "meter__fill", style: `width: ${Math.min(percentage, FULL)}%` }),
                el("span", { class: "meter__mark", style: `left: ${PASS_MARK}%` }),
            ],
        ),
        el("p", { class: "meter__legend", style: `--mark: ${PASS_MARK}%` }, `${PASS_MARK}% mark`),
    ]);

const describeOutcome = (result) =>
    result.passed
        ? "That's at or above the 80% mark. You know how the building works; enjoy your stay."
        : "The mark is 80%. Nothing changes for your stay: below are the rules worth a second look, and the front desk can explain any of them when you arrive.";

const describeTry = (result) =>
    result.attemptNumber > 1
        ? `This try: ${formatPercent(result.percentage)} of the questions you retook. Try ${result.attemptNumber} of ${MAX_ATTEMPTS}.`
        : `Try 1 of ${MAX_ATTEMPTS}.`;

const renderMissed = (question) =>
    el("li", { class: "missed" }, [
        el("p", { class: "missed__question", text: question.text }),
        renderNotice(question.sourceQuote),
    ]);

const retakeLabel = (count) =>
    count === 1 ? "Try the missed question again" : `Try the ${count} missed questions again`;

const renderRetake = (result, onRetake) =>
    result.attemptNumber >= MAX_ATTEMPTS
        ? el("p", {
              class: "alert alert--calm",
              text: "That was your last try for this quiz. The front desk will go over these rules with you when you arrive.",
          })
        : el("button", {
              class: "button",
              type: "button",
              id: "retake-button",
              text: retakeLabel(result.missedQuestions.length),
              onClick: onRetake,
          });

const renderMissedSection = (result, onRetake) =>
    result.missedQuestions.length === 0
        ? null
        : el("section", { class: "missed-section", "aria-labelledby": "missed-title" }, [
              el("h2", { id: "missed-title", text: "Rules worth a second look" }),
              el("ol", { class: "missed-list" }, result.missedQuestions.map(renderMissed)),
              renderRetake(result, onRetake),
          ]);

const renderReference = (attemptId, onRestart) =>
    el("footer", { class: "reference" }, [
        el("p", {}, ["Front desk reference: ", el("code", { text: attemptId })]),
        el("button", {
            class: "button button--quiet",
            type: "button",
            text: "Use another booking",
            onClick: onRestart,
        }),
    ]);

export const renderResult = (container, attempt, { onRetake, onRestart }) => {
    const { result } = attempt;
    const parts = [
        el("h1", { id: "result-title", tabindex: "-1" }, `You got ${formatPercent(result.combinedPercentage)} right`),
        renderMeter(result.combinedPercentage),
        el("p", { class: "guest__lead", text: describeOutcome(result) }),
        el("p", { class: "hint", text: describeTry(result) }),
        renderMissedSection(result, onRetake),
        renderReference(attempt.attemptId, onRestart),
    ];
    container.replaceChildren(...parts.filter(Boolean));
};
