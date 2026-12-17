import { describe, expect, it } from "vitest";
import type { MissedRule } from "../../../src/domain/past-mistakes.ts";
import { Question } from "../../../src/domain/question.ts";
import { Quiz } from "../../../src/domain/quiz.ts";
import { buildQuestions } from "./__fixtures__/questions.fixture.ts";

const OPTIONS = [
    { id: "A", text: "First option" },
    { id: "B", text: "Second option" },
    { id: "C", text: "Third option" },
    { id: "D", text: "Fourth option" },
];

const QUIET_HOURS = "Quiet hours are **10:00 PM to 8:00 AM** every day.";

const quietHoursQuestion = new Question({
    id: "q9",
    text: "When must the music stop?",
    sourceQuote: "quiet hours are 10:00 PM to 8:00 AM",
    options: OPTIONS,
    correctOptionIds: ["A"],
    risk: "medium",
});

const quiz = new Quiz({
    buildingId: "harbor-lofts",
    version: 2,
    houseRulesHash: "a".repeat(64),
    generatedBy: "stub/generator",
    judgedBy: "stub/judge",
    questions: [...buildQuestions(4), quietHoursQuestion],
});

const missedRule = (sourceQuote: string, missedPercentage: number): MissedRule => ({
    text: `Old question about ${sourceQuote}`,
    sourceQuote,
    missedPercentage,
    mostPickedWrongOption: null,
});

describe("Quiz.coverageOf", () => {
    it("covers a rule a question quotes, even in part, and counts the rules covered", () => {
        const rules = [missedRule(QUIET_HOURS, 60), missedRule("Pets are not allowed in the building.", 40)];

        const coverage = quiz.coverageOf(rules);

        expect(coverage).toEqual({
            covered: 1,
            total: 2,
            rules: [
                { ...rules[0], covered: true },
                { ...rules[1], covered: false },
            ],
        });
    });

    it("covers nothing when no rule is given", () => {
        expect(quiz.coverageOf([])).toEqual({ covered: 0, total: 0, rules: [] });
    });
});
