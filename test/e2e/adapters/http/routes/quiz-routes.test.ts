import { afterEach, describe, expect, it } from "vitest";
import { QuizGenerationFailedError } from "../../../../../src/application/errors/quiz-generation-failed-error.ts";
import { answerWith, postSubmit, startGuest } from "./__fixtures__/attempt-requests.fixture.ts";
import { PINE_COURT_GENERATION, type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

const QUESTION_FIELDS = ["id", "options", "risk", "text"];

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

const postQuiz = (url: string, buildingId: string, init: RequestInit = {}) =>
    fetch(`${url}/buildings/${buildingId}/quiz`, { method: "POST", ...init });

const fieldsOf = (question: object) => Object.keys(question).toSorted();

describe("POST /buildings/:buildingId/quiz", () => {
    it("generates version 1 of the quiz without correct answers", async () => {
        server = await startQuizServer();

        const response = await postQuiz(server.url, "pine-court");

        const body = await response.json();
        expect(response.status).toBe(200);
        expect(body).toMatchObject({ buildingId: "pine-court", version: 1, generatedBy: "stub/generator" });
        expect(body.questions).toHaveLength(6);
        expect(body.questions.map(fieldsOf)).toEqual(body.questions.map(() => QUESTION_FIELDS));
    });

    it("reuses the saved quiz without calling the LLM again", async () => {
        server = await startQuizServer();
        const first = await (await postQuiz(server.url, "pine-court")).json();

        const second = await (await postQuiz(server.url, "pine-court")).json();

        expect(second).toEqual(first);
        expect(server.generator.calls).toBe(1);
    });

    it("answers 404 for an unknown building", async () => {
        server = await startQuizServer();

        const response = await postQuiz(server.url, "nowhere-towers");

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "Unknown building: nowhere-towers" });
    });

    it("answers 400 for a blank building id", async () => {
        server = await startQuizServer();

        const response = await postQuiz(server.url, "%20");

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: expect.stringContaining("buildingId") });
    });

    it("answers 400 for a malformed JSON body", async () => {
        server = await startQuizServer();

        const response = await postQuiz(server.url, "pine-court", {
            headers: { "content-type": "application/json" },
            body: "{",
        });

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: expect.any(String) });
    });

    it("answers 503 when no quiz is saved and every model is down", async () => {
        server = await startQuizServer([new QuizGenerationFailedError(["stub/generator: rate limited"])]);

        const response = await postQuiz(server.url, "pine-court");

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: "quiz not available yet" });
    });

    it("answers 500 without internal details for an unexpected error", async () => {
        server = await startQuizServer([new Error("secret table name in a stack trace")]);

        const response = await postQuiz(server.url, "pine-court");

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ error: "internal server error" });
    });
});

const postPastMistakes = (url: string, buildingId: string) =>
    fetch(`${url}/buildings/${buildingId}/quiz/past-mistakes`, { method: "POST" });

type GuestPicks = Readonly<Record<string, string[]>>;

const seedFirstAttempts = async (url: string, picks: readonly GuestPicks[]) => {
    await postQuiz(url, "pine-court");
    await Promise.all(
        picks.map(async (guestPicks, index) =>
            postSubmit(url, await startGuest(url, `guest-${index + 1}`), answerWith(guestPicks)),
        ),
    );
};

const TWO_OF_FIVE_MISS_QUIET_HOURS: readonly GuestPicks[] = [{ q2: ["B"] }, { q2: ["C"] }, { q1: ["B"] }, {}, {}];

describe("POST /buildings/:buildingId/quiz/past-mistakes", () => {
    it("saves the next version focused on the rule 2 of 5 guests missed, with its coverage", async () => {
        server = await startQuizServer([PINE_COURT_GENERATION, PINE_COURT_GENERATION]);
        await seedFirstAttempts(server.url, TWO_OF_FIVE_MISS_QUIET_HOURS);

        const response = await postPastMistakes(server.url, "pine-court");

        const body = await response.json();
        expect(response.status).toBe(200);
        expect(body).toMatchObject({ buildingId: "pine-court", version: 2, strategy: "past-mistakes" });
        expect(body.questions.map(fieldsOf)).toEqual(body.questions.map(() => QUESTION_FIELDS));
        expect(body.coverage).toEqual({
            covered: 1,
            total: 1,
            rules: [
                {
                    text: "When are quiet hours?",
                    sourceQuote: "Quiet hours are 9:00 PM to 7:00 AM.",
                    missedPercentage: 40,
                    mostPickedWrongOption: "Second option",
                    covered: true,
                },
            ],
        });
        expect(server.generator.focuses[1]).toHaveLength(1);
    });

    it("makes the new version the one guests and the report get", async () => {
        server = await startQuizServer([PINE_COURT_GENERATION, PINE_COURT_GENERATION]);
        await seedFirstAttempts(server.url, TWO_OF_FIVE_MISS_QUIET_HOURS);
        await postPastMistakes(server.url, "pine-court");

        const quiz = await (await postQuiz(server.url, "pine-court")).json();
        const report = await (await fetch(`${server.url}/buildings/pine-court/most-missed`)).json();

        expect(quiz).toMatchObject({ version: 2, strategy: "past-mistakes" });
        expect(report).toEqual({
            buildingId: "pine-court",
            quizVersion: 2,
            quizStrategy: "past-mistakes",
            questions: [],
        });
        expect(server.generator.calls).toBe(2);
    });

    it("answers 409 with the progress when fewer than 5 guests answered, without calling the LLM", async () => {
        server = await startQuizServer();
        await seedFirstAttempts(server.url, [{ q2: ["B"] }, { q2: ["B"] }]);

        const response = await postPastMistakes(server.url, "pine-court");

        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({
            error: "3 more guests needed before generating from past mistakes (2 of 5)",
            reason: "NotEnoughFirstAttemptsError",
            firstAttempts: 2,
            minimum: 5,
        });
        expect(server.generator.calls).toBe(1);
    });

    it("answers 409 with good news when no rule was missed by enough guests", async () => {
        server = await startQuizServer();
        await seedFirstAttempts(server.url, [{ q2: ["B"] }, {}, {}, {}, {}]);

        const response = await postPastMistakes(server.url, "pine-court");

        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({
            error: "No rule was missed by enough guests: the current quiz is working",
            reason: "NoCommonMistakesError",
        });
        expect(server.generator.calls).toBe(1);
    });

    it("answers 503 when generation fails, keeping the current version", async () => {
        server = await startQuizServer([PINE_COURT_GENERATION, new QuizGenerationFailedError(["stub: down"])]);
        await seedFirstAttempts(server.url, TWO_OF_FIVE_MISS_QUIET_HOURS);

        const response = await postPastMistakes(server.url, "pine-court");

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: "quiz not available yet" });
        expect(await (await postQuiz(server.url, "pine-court")).json()).toMatchObject({ version: 1, strategy: "full" });
    });

    it("answers 503 before any quiz exists", async () => {
        server = await startQuizServer();

        const response = await postPastMistakes(server.url, "pine-court");

        expect(response.status).toBe(503);
    });

    it("answers 404 for an unknown building", async () => {
        server = await startQuizServer();

        const response = await postPastMistakes(server.url, "nowhere-towers");

        expect(response.status).toBe(404);
    });
});
