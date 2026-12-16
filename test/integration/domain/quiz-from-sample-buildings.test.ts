import { describe, expect, it } from "vitest";
import { generatedQuizSchema } from "../../../src/application/schemas/generated-quiz-schema.ts";
import { HouseRules } from "../../../src/domain/house-rules.ts";
import { Quiz } from "../../../src/domain/quiz.ts";
import {
    DEPOSIT_TRAP_QUESTION,
    HARBOR_LOFTS_QUESTIONS,
    PINE_COURT_QUESTIONS,
} from "../../__fixtures__/generated-quizzes.fixture.ts";
import { type FixtureFile, readFixture } from "../../__fixtures__/house-rules-files.fixture.ts";

const HARBOR_LOFTS = "house-rules-harbor-lofts.md";
const PINE_COURT = "house-rules-pine-court.md";

const MODELS = { generatedBy: "stub/generator", judgedBy: "stub/judge" };

const buildQuiz = async (file: FixtureFile, questions: readonly unknown[]) => {
    const houseRules = new HouseRules({ content: (await readFixture(file)).toString("utf8"), sourceUrl: file });
    const { questions: candidates } = generatedQuizSchema.parse({ questions });
    return Quiz.create({ buildingId: file, version: 1, houseRules, ...MODELS, candidates });
};

describe("a generated quiz for the sample buildings", () => {
    it.each([
        [HARBOR_LOFTS, HARBOR_LOFTS_QUESTIONS],
        [PINE_COURT, PINE_COURT_QUESTIONS],
    ] as const)("keeps every grounded question for %s", async (file, questions) => {
        const { quiz, rejected } = await buildQuiz(file, questions);

        expect(quiz.questions).toHaveLength(6);
        expect(rejected).toEqual([]);
    });

    it("drops the trap quote that claims Pine Court holds a $250 deposit", async () => {
        const { rejected } = await buildQuiz(PINE_COURT, [...PINE_COURT_QUESTIONS, DEPOSIT_TRAP_QUESTION]);

        expect(rejected).toEqual([{ index: 6, reason: expect.stringContaining("quote") }]);
    });

    it("supports Harbor Lofts' $250 deposit quote only in Harbor Lofts", async () => {
        const harborDeposit = HARBOR_LOFTS_QUESTIONS[3];

        const { rejected } = await buildQuiz(PINE_COURT, [...PINE_COURT_QUESTIONS, harborDeposit]);

        expect(rejected).toEqual([{ index: 6, reason: expect.stringContaining("quote") }]);
    });
});
