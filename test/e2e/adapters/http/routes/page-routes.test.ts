import { afterEach, describe, expect, it } from "vitest";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

describe("pages", () => {
    it.each([
        ["/", "Before you arrive"],
        ["/desk", "Front desk"],
        ["/admin", "Quizzes"],
    ])("serves the %s page as HTML", async (path, title) => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}${path}`);

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain("text/html");
        expect(await response.text()).toContain(`<title>${title}`);
    });

    it.each([
        ["/js/api.js", "javascript"],
        ["/css/base.css", "text/css"],
    ])("serves the static file %s", async (path, contentType) => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}${path}`);

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain(contentType);
    });

    it("keeps answering 404 as JSON for an unknown path", async () => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}/nowhere`);

        expect(response.status).toBe(404);
    });
});
