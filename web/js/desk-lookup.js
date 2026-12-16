import { el } from "./dom.js";
import { renderNotice } from "./notice.js";

const PASS_MARK = 80;

const formatPercent = (value) => `${Math.round(value)}%`;

const renderOutcome = (result) =>
    result.passed
        ? el("p", { class: "outcome outcome--passed" }, [
              el("strong", { text: formatPercent(result.combinedPercentage) }),
              ` right, at or above the ${PASS_MARK}% mark.`,
          ])
        : el("p", { class: "outcome outcome--below" }, [
              el("strong", { text: formatPercent(result.combinedPercentage) }),
              ` right, below the ${PASS_MARK}% mark. Go over the rules below at check-in.`,
          ]);

const renderMissed = (question) =>
    el("li", {}, [el("p", { class: "lookup__question", text: question.text }), renderNotice(question.sourceQuote)]);

const renderMissedList = (result) =>
    result.missedQuestions.length === 0
        ? el("p", { class: "hint", text: "No missed rules." })
        : el("div", {}, [
              el("h3", { text: `Missed rules (${result.missedQuestions.length})` }),
              el("ol", { class: "lookup__missed" }, result.missedQuestions.map(renderMissed)),
          ]);

const renderFacts = (attempt, buildingName) =>
    el("dl", { class: "facts" }, [
        el("dt", { text: "Building" }),
        el("dd", { text: buildingName }),
        el("dt", { text: "Try" }),
        el("dd", { text: `${attempt.attemptNumber}, on quiz version ${attempt.quizVersion}` }),
    ]);

export const renderLookup = (container, attempt, buildingName) => {
    container.replaceChildren(
        el("article", { class: "lookup__card" }, [
            renderFacts(attempt, buildingName),
            attempt.result
                ? [renderOutcome(attempt.result), renderMissedList(attempt.result)]
                : el("p", {
                      class: "outcome",
                      text: "This guest started the quiz but hasn't sent their answers yet.",
                  }),
        ]),
    );
};
