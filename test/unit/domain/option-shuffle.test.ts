import { describe, expect, it } from "vitest";
import { OptionShuffle } from "../../../src/domain/option-shuffle.ts";
import { Question, type QuestionOption } from "../../../src/domain/question.ts";

const OPTIONS: readonly QuestionOption[] = [
    { id: "A", text: "Book a garage spot in advance" },
    { id: "B", text: "Park anywhere on the street" },
    { id: "C", text: "Pay the garage $18 per night" },
    { id: "D", text: "Leave the car at the entrance" },
];

const SEED = "a".repeat(64);

const buildQuestion = (correctOptionIds: readonly string[], text = "Where can you park?") =>
    new Question({
        id: "q3",
        text,
        sourceQuote: "A spot must be booked in advance",
        options: OPTIONS,
        correctOptionIds,
        risk: "medium",
    });

const correctTexts = (question: Question) =>
    question.options.filter(({ id }) => question.correctOptionIds.has(id)).map(({ text }) => text);

const idsOfTexts = (question: Question, texts: readonly string[]) =>
    question.options.filter(({ text }) => texts.includes(text)).map(({ id }) => id);

const texts = (question: Question) => question.options.map(({ text }) => text);

const rightAnswerPosition = (question: Question) => texts(question).indexOf("Book a garage spot in advance");

const QUESTION_TEXTS = Array.from({ length: 12 }, (_, index) => `Question number ${index + 1}?`);

describe("OptionShuffle", () => {
    it("keeps the right answer of a single-answer question on the same text", () => {
        const shuffled = OptionShuffle.shuffle(buildQuestion(["A"]), SEED);

        expect(correctTexts(shuffled)).toEqual(["Book a garage spot in advance"]);
    });

    it("keeps every right answer of a multiple-answer question on the same text", () => {
        const shuffled = OptionShuffle.shuffle(buildQuestion(["A", "C"]), SEED);

        expect(correctTexts(shuffled).toSorted()).toEqual([
            "Book a garage spot in advance",
            "Pay the garage $18 per night",
        ]);
    });

    it("labels the options A to D in display order", () => {
        const shuffled = OptionShuffle.shuffle(buildQuestion(["A"]), SEED);

        expect(shuffled.options.map(({ id }) => id)).toEqual(["A", "B", "C", "D"]);
    });

    it("keeps the same four option texts", () => {
        const shuffled = OptionShuffle.shuffle(buildQuestion(["A"]), SEED);

        expect(texts(shuffled).toSorted()).toEqual(OPTIONS.map(({ text }) => text).toSorted());
    });

    it("keeps the question id, text, source quote and risk", () => {
        const question = buildQuestion(["A", "C"]);

        const shuffled = OptionShuffle.shuffle(question, SEED);

        expect(shuffled).toMatchObject({
            id: question.id,
            text: question.text,
            sourceQuote: question.sourceQuote,
            risk: question.risk,
            isMultipleAnswer: true,
        });
    });

    it.each([
        ["single-answer", ["A"], ["Book a garage spot in advance", "Park anywhere on the street"]],
        ["multiple-answer", ["A", "C"], ["Book a garage spot in advance", "Leave the car at the entrance"]],
    ])("scores the same chosen texts the same on a %s question", (_kind, correct, chosen) => {
        const question = buildQuestion(correct);

        const shuffled = OptionShuffle.shuffle(question, SEED);

        expect(shuffled.score(idsOfTexts(shuffled, chosen))).toBe(question.score(idsOfTexts(question, chosen)));
    });

    it("gives the same order for the same question and seed", () => {
        const question = buildQuestion(["A"]);

        const orders = [OptionShuffle.shuffle(question, SEED), OptionShuffle.shuffle(question, SEED)].map(texts);

        expect(orders[0]).toEqual(orders[1]);
    });

    it("moves a right answer written first away from the first position for some questions", () => {
        const questions = QUESTION_TEXTS.map((text) => buildQuestion(["A"], text));

        const positions = questions.map((question) => rightAnswerPosition(OptionShuffle.shuffle(question, SEED)));

        expect(new Set(positions).size).toBeGreaterThanOrEqual(3);
    });

    it("orders the options differently for a different seed", () => {
        const question = buildQuestion(["A"]);
        const seeds = ["b", "c", "d", "e", "f"].map((letter) => letter.repeat(64));

        const orders = seeds.map((seed) => texts(OptionShuffle.shuffle(question, seed)).join("|"));

        expect(new Set(orders).size).toBeGreaterThan(1);
    });
});
