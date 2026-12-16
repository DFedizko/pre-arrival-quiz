import { describe, expect, it } from "vitest";
import {
    QUIZ_VALIDATION,
    REJECTION_REASONS,
} from "../../../../src/application/quiz-generation/generated-quiz-validation.ts";
import { GeneratedQuizValidator } from "../../../../src/application/quiz-generation/generated-quiz-validator.ts";
import { HouseRules } from "../../../../src/domain/house-rules.ts";
import {
    DEPOSIT_TRAP_QUESTION,
    generatedQuestion,
    HARBOR_LOFTS_QUESTIONS,
    PINE_COURT_QUESTIONS,
} from "../../../support/generated-quizzes.ts";
import { type FixtureFile, readFixture } from "../../../support/house-rules-fixtures.ts";

const HARBOR_LOFTS = "house-rules-harbor-lofts.md";
const PINE_COURT = "house-rules-pine-court.md";

const loadHouseRules = async (file: FixtureFile) =>
    new HouseRules({ content: (await readFixture(file)).toString("utf8"), sourceUrl: `https://example.test/${file}` });

const validateAgainst = async (file: FixtureFile, questions: readonly unknown[]) =>
    new GeneratedQuizValidator().validate(
        { questions },
        { houseRules: await loadHouseRules(file), buildingId: file, version: 1 },
    );

const HARBOR_DEPOSIT_QUESTION = HARBOR_LOFTS_QUESTIONS[3];

describe("GeneratedQuizValidator against the sample buildings", () => {
    it.each([
        [HARBOR_LOFTS, HARBOR_LOFTS_QUESTIONS],
        [PINE_COURT, PINE_COURT_QUESTIONS],
    ] as const)("accepts every grounded question for %s", async (file, questions) => {
        const result = await validateAgainst(file, questions);

        expect(result).toMatchObject({ outcome: QUIZ_VALIDATION.VALID, rejected: [] });
        expect(result.outcome === QUIZ_VALIDATION.VALID && result.quiz.questions).toHaveLength(6);
    });

    it("rejects the trap quote that claims Pine Court holds a $250 deposit", async () => {
        const result = await validateAgainst(PINE_COURT, [...PINE_COURT_QUESTIONS, DEPOSIT_TRAP_QUESTION]);

        expect(result).toMatchObject({
            outcome: QUIZ_VALIDATION.VALID,
            rejected: [{ index: 6, reason: REJECTION_REASONS.QUOTE_NOT_FOUND }],
        });
    });

    it("grounds the $250 deposit quote in Harbor Lofts but not in Pine Court", async () => {
        const harbor = await validateAgainst(HARBOR_LOFTS, [...HARBOR_LOFTS_QUESTIONS]);
        const pine = await validateAgainst(PINE_COURT, [...PINE_COURT_QUESTIONS, HARBOR_DEPOSIT_QUESTION]);

        expect(harbor).toMatchObject({ outcome: QUIZ_VALIDATION.VALID, rejected: [] });
        expect(pine).toMatchObject({ rejected: [{ index: 6, reason: REJECTION_REASONS.QUOTE_NOT_FOUND }] });
    });

    it("grounds a quote that spans a line break in the Markdown", async () => {
        const spanning = generatedQuestion({
            text: "When can you ask for late check-out?",
            sourceQuote: "Late check-out costs $40 per hour and must be requested before 8:00 PM the night before.",
        });

        const result = await validateAgainst(HARBOR_LOFTS, [...HARBOR_LOFTS_QUESTIONS.slice(0, 5), spanning]);

        expect(result).toMatchObject({ outcome: QUIZ_VALIDATION.VALID, rejected: [] });
    });
});
