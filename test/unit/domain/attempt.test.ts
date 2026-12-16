import { describe, expect, it } from "vitest";
import { Attempt } from "../../../src/domain/attempt.ts";
import { AnswersMismatchError } from "../../../src/domain/errors/answers-mismatch-error.ts";
import { AttemptLimitReachedError } from "../../../src/domain/errors/attempt-limit-reached-error.ts";
import { AttemptNotSubmittedError } from "../../../src/domain/errors/attempt-not-submitted-error.ts";
import { DomainError } from "../../../src/domain/errors/domain-error.ts";
import { NothingToRetakeError } from "../../../src/domain/errors/nothing-to-retake-error.ts";
import { ALL_RIGHT, buildMixedQuiz } from "./__fixtures__/quizzes.fixture.ts";

const GUEST = "guest-0042";
const STARTED_AT = new Date("2026-12-16T10:00:00.000Z");
const SUBMITTED_AT = new Date("2026-12-16T10:05:00.000Z");
const LATER = new Date("2026-12-16T11:00:00.000Z");

const QUIZ = buildMixedQuiz();
const QUIZ_REFERENCE = { buildingId: "harbor-lofts", version: 2 };

const FIRST_ANSWERS = new Map([
    ["q1", ["A", "B"]],
    ["q2", ["A"]],
    ["q3", ["B"]],
    ["q4", ["A", "B", "C"]],
    ["q5", ["A"]],
    ["q6", ["A", "B"]],
]);

const RETAKE_ANSWERS = new Map([
    ["q1", ["A", "B", "C"]],
    ["q3", ["B"]],
]);

const startAttempt = () => Attempt.create(QUIZ, GUEST, STARTED_AT);

const submitFirst = () => startAttempt().submit(QUIZ, FIRST_ANSWERS, SUBMITTED_AT);

const submitRetake = (previous: Attempt, answers = RETAKE_ANSWERS) =>
    previous.retake(LATER).submit(QUIZ, answers, LATER);

describe("Attempt", () => {
    describe("create", () => {
        it("starts attempt 1 on every question of the quiz, in quiz order", () => {
            const attempt = startAttempt();

            expect(attempt).toMatchObject({
                guestReference: GUEST,
                quiz: QUIZ_REFERENCE,
                number: 1,
                questionIds: ["q1", "q2", "q3", "q4", "q5", "q6"],
                startedAt: STARTED_AT,
                result: undefined,
            });
            expect(attempt.quiz).toEqual(QUIZ_REFERENCE);
        });

        it("gets a new id each time", () => {
            expect(startAttempt().id).not.toBe(startAttempt().id);
        });

        it("freezes itself and its question ids", () => {
            const attempt = startAttempt();

            expect(Object.isFrozen(attempt)).toBe(true);
            expect(Object.isFrozen(attempt.questionIds)).toBe(true);
        });

        it.each([0, 4, 1.5])("rejects attempt number %s", (number) => {
            const build = () => new Attempt("a-1", GUEST, QUIZ_REFERENCE, number, ["q1"], STARTED_AT);

            expect(build).toThrow(DomainError);
        });

        it.each([[[]], [["q1", "q1"]]])("rejects question ids %j", (questionIds) => {
            const build = () => new Attempt("a-1", GUEST, QUIZ_REFERENCE, 1, questionIds, STARTED_AT);

            expect(build).toThrow(DomainError);
        });

        it.each(["", "  "])("rejects an empty guest reference %j", (guestReference) => {
            expect(() => Attempt.create(QUIZ, guestReference, STARTED_AT)).toThrow(DomainError);
        });
    });

    describe("submit", () => {
        it("keeps the points and selected options of every single and multiple answer", () => {
            const attempt = submitFirst();

            expect(attempt.result?.answers).toEqual([
                { questionId: "q1", optionIds: ["A", "B"], points: 8 / 3 },
                { questionId: "q2", optionIds: ["A"], points: 4 },
                { questionId: "q3", optionIds: ["B"], points: 0 },
                { questionId: "q4", optionIds: ["A", "B", "C"], points: 4 },
                { questionId: "q5", optionIds: ["A"], points: 4 },
                { questionId: "q6", optionIds: ["A", "B"], points: 4 },
            ]);
        });

        it("keeps its own weighted score, percentage and submission time", () => {
            const attempt = submitFirst();

            expect(attempt.result).toMatchObject({ score: 3.2, percentage: 80, submittedAt: SUBMITTED_AT });
        });

        it("returns a submitted copy and leaves the started attempt unchanged", () => {
            const started = startAttempt();

            const submitted = started.submit(QUIZ, FIRST_ANSWERS, SUBMITTED_AT);

            expect(started.result).toBeUndefined();
            expect(submitted).toMatchObject({ id: started.id, number: 1, startedAt: STARTED_AT });
            expect(Object.isFrozen(submitted.result?.answers)).toBe(true);
        });

        it("says whether it is submitted", () => {
            const started = startAttempt();

            const submitted = started.submit(QUIZ, FIRST_ANSWERS, SUBMITTED_AT);

            expect([started.isSubmitted(), submitted.isSubmitted()]).toEqual([false, true]);
        });

        it("returns the stored result on a second submit, without rescoring", () => {
            const submitted = submitFirst();

            const again = submitted.submit(QUIZ, ALL_RIGHT, LATER);

            expect(again).toBe(submitted);
        });

        it("stores an option selected twice only once", () => {
            const answers = new Map([...FIRST_ANSWERS, ["q2", ["A", "A"]]]);

            const attempt = startAttempt().submit(QUIZ, answers, SUBMITTED_AT);

            expect(attempt.result?.answers[1]).toEqual({ questionId: "q2", optionIds: ["A"], points: 4 });
        });

        it.each([
            ["a question is missing", new Map([...FIRST_ANSWERS].slice(1))],
            ["a question is not in the attempt", new Map([...FIRST_ANSWERS, ["q9", ["A"]]])],
        ])("rejects the answers when %s", (_case, answers) => {
            expect(() => startAttempt().submit(QUIZ, answers, SUBMITTED_AT)).toThrow(AnswersMismatchError);
        });

        it("rejects an option that is not in the question", () => {
            const answers = new Map([...FIRST_ANSWERS, ["q2", ["Z"]]]);

            expect(() => startAttempt().submit(QUIZ, answers, SUBMITTED_AT)).toThrow(DomainError);
        });

        it("rejects a quiz version other than its own", () => {
            const stale = new Attempt("a-1", GUEST, { ...QUIZ_REFERENCE, version: 1 }, 1, ["q1"], STARTED_AT);

            expect(() => stale.submit(QUIZ, new Map([["q1", ["A"]]]), SUBMITTED_AT)).toThrow(DomainError);
        });
    });

    describe("retake", () => {
        it("starts the next attempt on the same quiz with only the questions below 4 points", () => {
            const first = submitFirst();

            const retake = first.retake(LATER);

            expect(retake).toMatchObject({
                guestReference: GUEST,
                quiz: first.quiz,
                number: 2,
                questionIds: ["q1", "q3"],
                startedAt: LATER,
                result: undefined,
            });
            expect(retake.id).not.toBe(first.id);
        });

        it("scores a retake with the full quiz weights of its own questions", () => {
            const retake = submitRetake(submitFirst());

            expect(retake.result).toMatchObject({ score: 1.81, percentage: 45.25 });
        });

        it("refuses a retake of an attempt not submitted yet", () => {
            expect(() => startAttempt().retake(LATER)).toThrow(AttemptNotSubmittedError);
        });

        it("refuses a retake when every question got 4 points", () => {
            const perfect = startAttempt().submit(QUIZ, ALL_RIGHT, SUBMITTED_AT);

            expect(() => perfect.retake(LATER)).toThrow(NothingToRetakeError);
        });

        it("refuses a fourth attempt", () => {
            const missAgain = new Map([["q3", ["B"]]]);
            const third = submitRetake(submitRetake(submitFirst()), missAgain);

            expect(third.number).toBe(3);
            expect(() => third.retake(LATER)).toThrow(AttemptLimitReachedError);
        });
    });
});
