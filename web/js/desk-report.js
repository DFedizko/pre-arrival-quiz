import { el } from "./dom.js";
import { renderNotice, renderRisk } from "./notice.js";

const formatPercent = (value) => `${Math.round(value)}%`;

const renderShare = (question) =>
    el("div", { class: "share" }, [
        el("span", { class: "share__bar", "aria-hidden": "true" }, [
            el("span", { class: "share__fill", style: `width: ${question.missedPercentage}%` }),
        ]),
        el("span", { class: "share__value" }, [
            el("strong", { text: formatPercent(question.missedPercentage) }),
            ` (${question.missedCount} of ${question.firstAttempts})`,
        ]),
    ]);

const renderWrongPick = (question) =>
    question.mostPickedWrongOption
        ? el("div", { class: "wrong-pick" }, [
              el("span", { class: "wrong-pick__text", text: `“${question.mostPickedWrongOption.text}”` }),
              el("span", { class: "hint", text: `picked ${question.mostPickedWrongOption.count} times` }),
          ])
        : el("span", { class: "hint", text: "No wrong answer picked" });

const renderWordingFlag = () =>
    el("p", { class: "wording-flag" }, [
        el("strong", { text: "Review the wording. " }),
        "More guests chose this wrong answer than the right one, so the rule is probably read the wrong way.",
    ]);

const renderRow = (question) =>
    el("tr", { class: question.wrongOptionBeatsRight ? "report-row report-row--flagged" : "report-row" }, [
        el("th", { scope: "row" }, [
            el("p", { class: "report-row__question", text: question.text }),
            question.wrongOptionBeatsRight ? renderWordingFlag() : null,
            el("details", { class: "report-row__rule" }, [
                el("summary", { text: "Show the rule" }),
                renderNotice(question.sourceQuote),
            ]),
        ]),
        el("td", {}, renderRisk(question.risk)),
        el("td", {}, renderShare(question)),
        el("td", {}, renderWrongPick(question)),
    ]);

const renderTable = (questions) =>
    el("table", { class: "report-table" }, [
        el("caption", { class: "visually-hidden", text: "Questions by share of guests who missed them" }),
        el("thead", {}, [
            el("tr", {}, [
                el("th", { scope: "col", text: "Question" }),
                el("th", { scope: "col", text: "Risk" }),
                el("th", { scope: "col", text: "Missed on first try" }),
                el("th", { scope: "col", text: "Most-picked wrong answer" }),
            ]),
        ]),
        el("tbody", {}, questions.map(renderRow)),
    ]);

const renderEmpty = (title, text, link) =>
    el("div", { class: "empty" }, [
        el("h2", { text: title }),
        el("p", { text }),
        link ? el("a", { class: "button button--quiet", href: link.href, text: link.text }) : null,
    ]);

const guestsIn = (questions) => questions[0]?.firstAttempts ?? 0;

const flaggedIn = (questions) => questions.filter(({ wrongOptionBeatsRight }) => wrongOptionBeatsRight).length;

export const describeReport = (report) => {
    if (report.quizVersion === null) return "";
    const guests = guestsIn(report.questions);
    const flagged = flaggedIn(report.questions);
    const flagText = flagged === 0 ? "" : ` ${flagged} rule${flagged === 1 ? "" : "s"} to reword.`;
    const guestText = guests === 1 ? "1 guest" : `${guests} guests`;
    return `Quiz version ${report.quizVersion}, from the first try of ${guestText}.${flagText}`;
};

export const renderReport = (container, report) => {
    if (report.quizVersion === null) {
        container.replaceChildren(
            renderEmpty("No quiz for this building yet", "Generate one, then guests can take it before they arrive.", {
                href: "/admin",
                text: "Go to quizzes",
            }),
        );
        return;
    }
    if (report.questions.length === 0) {
        container.replaceChildren(
            renderEmpty(
                "No guest has taken this quiz yet",
                "Once guests answer, the rules they miss most show up here, the most missed first.",
            ),
        );
        return;
    }
    container.replaceChildren(renderTable(report.questions));
};
