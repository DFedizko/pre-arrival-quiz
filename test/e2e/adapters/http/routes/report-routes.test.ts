import { afterEach, describe, expect, it } from "vitest";
import { answerWith, postRetake, postSubmit, startGuest } from "./__fixtures__/attempt-requests.fixture.ts";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

const getReport = (url: string, buildingId: string) => fetch(`${url}/buildings/${buildingId}/most-missed`);

const seedGuest = async (url: string, guestReference: string, picks: Readonly<Record<string, string[]>>) => {
    const attemptId = await startGuest(url, guestReference);
    await postSubmit(url, attemptId, answerWith(picks));
    return attemptId;
};

const seedAttempts = async (url: string) => {
    const firstId = await seedGuest(url, "guest-a", { q1: ["B"], q2: ["C"] });
    const retake = await (await postRetake(url, firstId)).json();
    await postSubmit(url, retake.attemptId, answerWith({ q1: ["C"] }, ["q1", "q2"]));
    await seedGuest(url, "guest-b", { q1: ["B"] });
    await seedGuest(url, "guest-c", { q5: ["A"] });
    await startGuest(url, "guest-d");
};

describe("GET /buildings/:buildingId/most-missed", () => {
    it("ranks questions by share missed on submitted first attempts, retakes ignored", async () => {
        server = await startQuizServer();
        await seedAttempts(server.url);

        const response = await getReport(server.url, "pine-court");

        const report = await response.json();
        expect(response.status).toBe(200);
        expect(report).toMatchObject({ buildingId: "pine-court", quizVersion: 1 });
        expect(report.questions.map(({ id }: { id: string }) => id)).toEqual(["q1", "q5", "q2", "q6", "q4", "q3"]);
        expect(report.questions[0]).toEqual({
            id: "q1",
            text: "When does check-in start?",
            sourceQuote: "Check-in is from **3:00 PM**.",
            risk: "low",
            firstAttempts: 3,
            missedCount: 2,
            missedPercentage: 66.67,
            mostPickedWrongOption: { id: expect.any(String), text: "Second option", count: 2 },
            wrongOptionBeatsRight: true,
        });
        expect(report.questions[2]).toMatchObject({
            missedPercentage: 33.33,
            mostPickedWrongOption: { text: "Third option", count: 1 },
            wrongOptionBeatsRight: false,
        });
    });

    it("reports no question before any guest submits", async () => {
        server = await startQuizServer();
        await startGuest(server.url, "guest-a");

        const report = await (await getReport(server.url, "pine-court")).json();

        expect(report).toEqual({ buildingId: "pine-court", quizVersion: 1, quizStrategy: "full", questions: [] });
    });

    it("answers 404 for an unknown building", async () => {
        server = await startQuizServer();

        const response = await getReport(server.url, "nowhere-towers");

        expect(response.status).toBe(404);
    });
});
