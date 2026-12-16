import { afterEach, describe, expect, it } from "vitest";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

describe("GET /health", () => {
    it("answers that the server is up", async () => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}/health`);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
    });
});
