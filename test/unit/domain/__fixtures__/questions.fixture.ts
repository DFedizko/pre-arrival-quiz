import { Question, type QuestionOption } from "../../../../src/domain/question.ts";

export const OPTIONS: readonly QuestionOption[] = [
    { id: "A", text: "Park in the garage" },
    { id: "B", text: "Register the plate at the desk" },
    { id: "C", text: "Park on the street" },
    { id: "D", text: "Leave the car at the entrance" },
];

export const buildQuestion = (id: string, correctOptionIds: readonly string[] = ["A"]) =>
    new Question({
        id,
        text: `Question ${id}`,
        sourceQuote: `Quote for ${id}`,
        options: OPTIONS,
        correctOptionIds,
        risk: "low",
    });

export const buildQuestions = (count: number) =>
    Array.from({ length: count }, (_, index) => buildQuestion(`q${index + 1}`));
