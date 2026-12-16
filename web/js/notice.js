import { el } from "./dom.js";

const BOLD_MARK = "**";
const MARKS_PER_SPAN = 2;
const RISK_LEVELS = ["low", "medium", "high"];
const RISK_NAMES = { low: "Low risk", medium: "Medium risk", high: "High risk" };

const toInline = (part, index) => (index % MARKS_PER_SPAN === 1 ? el("strong", { text: part }) : part);

export const renderRuleText = (markdown) => markdown.split(BOLD_MARK).map(toInline);

export const renderNotice = (quote, source = "From the house rules") =>
    el("blockquote", { class: "notice" }, [
        el("p", {}, renderRuleText(quote)),
        el("span", { class: "notice__source", text: source }),
    ]);

const renderPip = (level, risk) =>
    el("span", {
        class: RISK_LEVELS.indexOf(level) <= RISK_LEVELS.indexOf(risk) ? "risk__pip risk__pip--on" : "risk__pip",
    });

export const renderRisk = (risk) =>
    el("span", { class: "risk" }, [
        el(
            "span",
            { class: "risk__pips", "aria-hidden": "true" },
            RISK_LEVELS.map((level) => renderPip(level, risk)),
        ),
        RISK_NAMES[risk] ?? risk,
    ]);
