import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/domain-error.ts";
import { Question, type QuestionOption } from "../../../src/domain/question.ts";

const OPTIONS: readonly QuestionOption[] = [
    { id: "A", text: "Park in the garage" },
    { id: "B", text: "Register the plate at the desk" },
    { id: "C", text: "Park on the street" },
    { id: "D", text: "Leave the car at the entrance" },
];

const FULL_POINTS = 4;
const HALF_POINTS = 2;
const NO_POINTS = 0;

const singleAnswer = new Question({ id: "q1", options: OPTIONS, correctOptionIds: ["A"] });
const multipleAnswer = new Question({ id: "q2", options: OPTIONS, correctOptionIds: ["A", "B"] });

describe("Question", () => {
    describe("construction", () => {
        it("keeps its id, options and correct option ids", () => {
            expect(multipleAnswer.id).toBe("q2");
            expect(multipleAnswer.options).toEqual(OPTIONS);
            expect([...multipleAnswer.correctOptionIds]).toEqual(["A", "B"]);
        });

        it("rejects fewer than 4 options", () => {
            const create = () => new Question({ id: "q", options: OPTIONS.slice(0, 3), correctOptionIds: ["A"] });
            expect(create).toThrow(DomainError);
        });

        it("rejects more than 4 options", () => {
            const options = [...OPTIONS, { id: "E", text: "Extra" }];
            const create = () => new Question({ id: "q", options, correctOptionIds: ["A"] });
            expect(create).toThrow(DomainError);
        });

        it("rejects a question without a correct option", () => {
            const create = () => new Question({ id: "q", options: OPTIONS, correctOptionIds: [] });
            expect(create).toThrow(DomainError);
        });

        it("rejects a correct option id that is not among the options", () => {
            const create = () => new Question({ id: "q", options: OPTIONS, correctOptionIds: ["Z"] });
            expect(create).toThrow(DomainError);
        });

        it("rejects duplicate option ids", () => {
            const options = [...OPTIONS.slice(0, 3), { id: "A", text: "Same id again" }];
            const create = () => new Question({ id: "q", options, correctOptionIds: ["A"] });
            expect(create).toThrow(DomainError);
        });
    });

    describe("isMultipleAnswer", () => {
        it("is false with one correct option", () => {
            expect(singleAnswer.isMultipleAnswer).toBe(false);
        });

        it("is true with more than one correct option", () => {
            expect(multipleAnswer.isMultipleAnswer).toBe(true);
        });

        it("counts a repeated correct option id once", () => {
            const question = new Question({ id: "q", options: OPTIONS, correctOptionIds: ["A", "A"] });
            expect(question.isMultipleAnswer).toBe(false);
        });
    });

    describe("score of a single-answer question", () => {
        it("gives full points for the right pick", () => {
            expect(singleAnswer.score(["A"])).toBe(FULL_POINTS);
        });

        it("gives no points for a wrong pick", () => {
            expect(singleAnswer.score(["C"])).toBe(NO_POINTS);
        });

        it("gives no points when the right pick comes with a wrong one", () => {
            expect(singleAnswer.score(["A", "C"])).toBe(NO_POINTS);
        });
    });

    describe("score of a multiple-answer question", () => {
        it("gives full points for every correct option", () => {
            expect(multipleAnswer.score(["A", "B"])).toBe(FULL_POINTS);
        });

        it("gives half points for one of two correct options", () => {
            expect(multipleAnswer.score(["A"])).toBe(HALF_POINTS);
        });

        it("cancels a correct pick with a wrong pick", () => {
            expect(multipleAnswer.score(["A", "C"])).toBe(NO_POINTS);
        });

        it("gives no points for ticking every option", () => {
            expect(multipleAnswer.score(["A", "B", "C", "D"])).toBe(NO_POINTS);
        });

        it("never goes below zero", () => {
            expect(multipleAnswer.score(["C", "D"])).toBe(NO_POINTS);
        });

        it("scores a fraction of the points proportionally", () => {
            const question = new Question({ id: "q", options: OPTIONS, correctOptionIds: ["A", "B", "C"] });
            const twoOfThreePoints = (FULL_POINTS * 2) / 3;
            expect(question.score(["A", "B"])).toBeCloseTo(twoOfThreePoints);
        });
    });

    describe("selections", () => {
        it("counts a repeated selection once", () => {
            expect(multipleAnswer.score(["A", "A"])).toBe(HALF_POINTS);
        });

        it("gives no points for an empty selection", () => {
            expect(singleAnswer.score([])).toBe(NO_POINTS);
        });

        it("rejects a selected id that is not one of the options", () => {
            expect(() => singleAnswer.score(["Z"])).toThrow(DomainError);
        });
    });
});
