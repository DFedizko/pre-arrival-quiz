import { afterEach, describe, expect, it } from "vitest";
import { QuizGenerationFailedError } from "../../../../../src/application/errors/quiz-generation-failed-error.ts";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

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
