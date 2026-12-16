import { describe, expect, it } from "vitest";
import { Attempt } from "../../../src/domain/attempt.ts";
import { CombinedResult } from "../../../src/domain/combined-result.ts";
import type { QuizAnswers } from "../../../src/domain/quiz.ts";
import { buildMixedQuiz } from "./__fixtures__/quizzes.fixture.ts";

const QUIZ = buildMixedQuiz();
const STARTED_AT = new Date("2026-12-16T10:00:00.000Z");
const LATER = new Date("2026-12-16T11:00:00.000Z");

const AT_THRESHOLD = new Map([
    ["q1", ["A", "B"]],
    ["q2", ["A"]],
    ["q3", ["B"]],
    ["q4", ["A", "B", "C"]],
    ["q5", ["A"]],
    ["q6", ["A", "B"]],
]);

const JUST_BELOW = new Map([
    ["q1", ["A", "B", "C"]],
    ["q2", ["B"]],
    ["q3", ["A"]],
    ["q4", ["A", "B"]],
    ["q5", ["A"]],
    ["q6", ["A", "B"]],
]);

const submitFirst = (answers: QuizAnswers) =>
    Attempt.create(QUIZ, "guest-0042", STARTED_AT).submit(QUIZ, answers, STARTED_AT);

const submitRetake = (previous: Attempt, answers: QuizAnswers) => previous.retake(LATER).submit(QUIZ, answers, LATER);

const missedIds = ({ missedQuestions }: CombinedResult) => missedQuestions.map(({ id }) => id);

describe("CombinedResult", () => {
    it("passes the guest at exactly 80% on a single attempt", () => {
        const result = CombinedResult.create(QUIZ, [submitFirst(AT_THRESHOLD)]);

        expect(result.percentage).toBe(80);
        expect(result.passed).toBe(true);
    });

    it("does not pass the guest just below 80%", () => {
        const result = CombinedResult.create(QUIZ, [submitFirst(JUST_BELOW)]);

        expect(result.percentage).toBe(79.99);
        expect(result.passed).toBe(false);
    });

    it("lists the questions still below 4 points, in quiz order", () => {
        const result = CombinedResult.create(QUIZ, [submitFirst(AT_THRESHOLD)]);

        expect(missedIds(result)).toEqual(["q1", "q3"]);
    });

    it("combines the right first answers with the retake answers over the whole quiz", () => {
        const first = submitFirst(JUST_BELOW);
        const retake = submitRetake(
            first,
            new Map([
                ["q2", ["A"]],
                ["q4", ["A", "B"]],
            ]),
        );
        const handValue = (4 * (1 + 1.1 + 1.21 + 1.4641 + 1.61051) + (8 / 3) * 1.331) / 7.71561;
        expect(handValue).toBeCloseTo(3.77, 4);

        const result = CombinedResult.create(QUIZ, [first, retake]);

        expect(result).toMatchObject({ score: 3.77, percentage: 94.25, passed: true });
        expect(missedIds(result)).toEqual(["q4"]);
    });

    it("counts the latest answer to a question even when it is worse", () => {
        const first = submitFirst(AT_THRESHOLD);
        const retake = submitRetake(
            first,
            new Map([
                ["q1", ["D"]],
                ["q3", ["A"]],
            ]),
        );

        const result = CombinedResult.create(QUIZ, [retake, first]);

        expect(missedIds(result)).toEqual(["q1"]);
        expect(result.score).toBe(3.48);
    });

    it("ignores an attempt that is not submitted yet", () => {
        const first = submitFirst(AT_THRESHOLD);

        const result = CombinedResult.create(QUIZ, [first, first.retake(LATER)]);

        expect(result.percentage).toBe(80);
    });

    it("owns the 80% passing threshold", () => {
        expect(CombinedResult.PASS_THRESHOLD).toBe(0.8);
    });
});
