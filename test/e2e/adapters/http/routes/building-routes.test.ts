import { afterEach, describe, expect, it } from "vitest";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

describe("GET /buildings", () => {
    it("lists the buildings guests can choose from", async () => {
        server = await startQuizServer();

        const response = await fetch(`${server.url}/buildings`);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            buildings: [
                { id: "harbor-lofts", name: "Harbor Lofts" },
                { id: "pine-court", name: "Pine Court Residences" },
            ],
        });
    });
});
