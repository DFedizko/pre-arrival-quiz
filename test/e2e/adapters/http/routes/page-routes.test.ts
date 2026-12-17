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
        ["/fonts/overpass-latin.woff2", "font/woff2"],
    ])("serves the static file %s", async (path, contentType) => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}${path}`);

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain(contentType);
    });

    it.each(["/", "/desk", "/admin"])("links %s to nothing outside the server", async (path) => {
        server = await startQuizServer();

        const html = await (await fetch(`${server.url}${path}`)).text();

        expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
    });

    it("serves the admin script that asks for a version focused on past mistakes", async () => {
        server = await startQuizServer();

        const script = await (await fetch(`${server.url}/js/admin-past-mistakes.js`)).text();

        expect(script).toContain("New version focused on past mistakes");
        expect(script).toContain("/quiz/past-mistakes");
    });

    it("answers 404 for an unknown path", async () => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}/nowhere`);

        expect(response.status).toBe(404);
    });
});
