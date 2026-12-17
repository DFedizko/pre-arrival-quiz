import { describe, expect, it } from "vitest";
import { DomainError } from "../../../src/domain/errors/domain-error.ts";
import { NoCommonMistakesError } from "../../../src/domain/errors/no-common-mistakes-error.ts";
import { NotEnoughFirstAttemptsError } from "../../../src/domain/errors/not-enough-first-attempts-error.ts";
import { PastMistakes, type RuleMissStats } from "../../../src/domain/past-mistakes.ts";

const missed = (rule: string, missedCount: number, firstAttempts = 5): RuleMissStats => ({
    text: `Question about ${rule}`,
    sourceQuote: `The house rule about ${rule}.`,
    firstAttempts,
    missedCount,
    mostPickedWrongOption: missedCount ? { text: `Wrong answer about ${rule}` } : null,
});

const reinforce = (stats: readonly RuleMissStats[]) => PastMistakes.create(stats).rulesToReinforce();

const textsOf = (stats: readonly RuleMissStats[]) => reinforce(stats).map(({ text }) => text);

describe("PastMistakes", () => {
    it("owns the thresholds that keep one isolated mistake from reshaping the quiz", () => {
        expect(PastMistakes.MIN_FIRST_ATTEMPTS).toBe(5);
        expect(PastMistakes.MIN_MISSED_PERCENTAGE).toBe(30);
        expect(PastMistakes.MAX_RULES_TO_REINFORCE).toBe(5);
    });

    it("reinforces a rule 2 of 5 guests missed, with its share and the wrong answer picked most", () => {
        const rules = reinforce([missed("quiet hours", 2), missed("check-in", 1), missed("parking", 0)]);

        expect(rules).toEqual([
            {
                text: "Question about quiet hours",
                sourceQuote: "The house rule about quiet hours.",
                missedPercentage: 40,
                mostPickedWrongOption: "Wrong answer about quiet hours",
            },
        ]);
    });

    it("puts the most missed rules first", () => {
        const stats = [missed("check-in", 2), missed("quiet hours", 5), missed("parking", 3)];

        expect(textsOf(stats)).toEqual([
            "Question about quiet hours",
            "Question about parking",
            "Question about check-in",
        ]);
    });

    it("keeps only the 5 most missed rules", () => {
        const stats = ["a", "b", "c", "d", "e", "f"].map((rule, index) => missed(rule, 5 - (index % 4)));

        expect(textsOf(stats)).toEqual([
            "Question about a",
            "Question about e",
            "Question about b",
            "Question about f",
            "Question about c",
        ]);
    });

    it("rounds the share missed to two decimals", () => {
        const [rule] = reinforce([missed("parking", 2, 6)]);

        expect(rule?.missedPercentage).toBe(33.33);
    });

    it("leaves out the wrong answer when guests picked none in particular", () => {
        const stats: RuleMissStats = { ...missed("parking", 2), mostPickedWrongOption: null };

        expect(reinforce([stats])[0]?.mostPickedWrongOption).toBeNull();
    });

    it("throws NotEnoughFirstAttemptsError with the count when fewer than 5 guests answered", () => {
        const learn = () => reinforce([missed("quiet hours", 2, 2)]);

        expect(learn).toThrow(NotEnoughFirstAttemptsError);
        expect(learn).toThrow(DomainError);
        expect(learn).toThrow(
            expect.objectContaining({
                firstAttempts: 2,
                minimum: 5,
                message: "3 more guests needed before generating from past mistakes (2 of 5)",
            }),
        );
    });

    it("says one more guest when only one is missing", () => {
        expect(() => reinforce([missed("quiet hours", 2, 4)])).toThrow(
            "1 more guest needed before generating from past mistakes (4 of 5)",
        );
    });

    it("counts no first attempt when no guest has submitted yet", () => {
        expect(() => reinforce([])).toThrow(expect.objectContaining({ firstAttempts: 0, minimum: 5 }));
    });

    it("throws NoCommonMistakesError when 4 guests scored 100% and 1 missed one rule", () => {
        const learn = () => reinforce([missed("quiet hours", 1), missed("parking", 0)]);

        expect(learn).toThrow(NoCommonMistakesError);
        expect(learn).toThrow(DomainError);
        expect(learn).toThrow("No rule was missed by enough guests: the current quiz is working");
    });

    it("reinforces a rule missed by exactly 30% of guests", () => {
        expect(textsOf([missed("parking", 3, 10)])).toEqual(["Question about parking"]);
    });
});
