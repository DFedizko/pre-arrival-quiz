import type { Question } from "../../../../src/domain/question.ts";
import { Quiz } from "../../../../src/domain/quiz.ts";
import { buildQuestion } from "./questions.fixture.ts";

export const MIXED_QUESTIONS = [
    buildQuestion("q1", ["A", "B", "C"]),
    buildQuestion("q2", ["A"]),
    buildQuestion("q3", ["A"]),
    buildQuestion("q4", ["A", "B", "C"]),
    buildQuestion("q5", ["A"]),
    buildQuestion("q6", ["A", "B"]),
];

export const buildMixedQuiz = (questions: readonly Question[] = MIXED_QUESTIONS) =>
    new Quiz({
        buildingId: "harbor-lofts",
        version: 2,
        houseRulesHash: "a".repeat(64),
        generatedBy: "groq/openai/gpt-oss-120b",
        judgedBy: "groq/qwen/qwen3-32b",
        questions,
    });

export const ALL_RIGHT = new Map([
    ["q1", ["A", "B", "C"]],
    ["q2", ["A"]],
    ["q3", ["A"]],
    ["q4", ["A", "B", "C"]],
    ["q5", ["A"]],
    ["q6", ["A", "B"]],
]);
