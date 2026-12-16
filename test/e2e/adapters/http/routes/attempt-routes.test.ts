import { afterEach, describe, expect, it } from "vitest";
import {
    answerWith,
    getAttempt,
    PINE_COURT_CORRECT,
    postAttempt,
    postRetake,
    postSubmit,
    startGuest,
} from "./__fixtures__/attempt-requests.fixture.ts";
import { type QuizServer, startQuizServer } from "./__fixtures__/quiz-server.fixture.ts";

const QUESTION_FIELDS = ["id", "multipleAnswer", "options", "text"];
const MISSED_TWO = answerWith({ q2: ["B"], q5: ["A"] });

let server: QuizServer | undefined;

afterEach(async () => {
    await server?.stop();
});

const fieldsOf = (question: object) => Object.keys(question).toSorted();

const submitFirst = async (url: string, guestReference: string) => {
    const attemptId = await startGuest(url, guestReference);
    await postSubmit(url, attemptId, MISSED_TWO);
    return attemptId;
};

describe("POST /buildings/:buildingId/attempts", () => {
    it("starts a first attempt with every question and no correct answers", async () => {
        server = await startQuizServer();

        const response = await postAttempt(server.url, "pine-court", "guest-demo-1");

        const body = await response.json();
        expect(response.status).toBe(201);
        expect(body).toMatchObject({ buildingId: "pine-court", quizVersion: 1, attemptNumber: 1 });
        expect(body.questions.map(fieldsOf)).toEqual(PINE_COURT_CORRECT.map(() => QUESTION_FIELDS));
    });

    it("gives the same guest the same first attempt again", async () => {
        server = await startQuizServer();
        const first = await startGuest(server.url, "guest-demo-1");

        const again = await startGuest(server.url, "guest-demo-1");

        expect(again).toBe(first);
    });

    it("answers 404 for an unknown building", async () => {
        server = await startQuizServer();

        const response = await postAttempt(server.url, "nowhere-towers", "guest-demo-1");

        expect(response.status).toBe(404);
    });

    it("answers 400 for a blank guest reference", async () => {
        server = await startQuizServer();

        const response = await postAttempt(server.url, "pine-court", " ");

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: expect.stringContaining("guestReference") });
    });
});

describe("GET /attempts/:attemptId", () => {
    it("reloads an open attempt with the same questions and no result", async () => {
        server = await startQuizServer();
        const started = await (await postAttempt(server.url, "pine-court", "guest-demo-1")).json();

        const response = await getAttempt(server.url, started.attemptId);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(started);
    });

    it("reloads a submitted attempt with its stored result", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");
        const result = await (await postSubmit(server.url, attemptId, MISSED_TWO)).json();

        const reloaded = await (await getAttempt(server.url, attemptId)).json();

        expect(reloaded.result).toEqual(result);
    });

    it("answers 404 for an unknown attempt", async () => {
        server = await startQuizServer();

        const response = await getAttempt(server.url, "missing");

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "Unknown attempt: missing" });
    });
});

describe("POST /attempts/:attemptId/submit", () => {
    it("scores the answers and lists the missed questions with their quotes", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");

        const response = await postSubmit(server.url, attemptId, MISSED_TWO);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            attemptId,
            attemptNumber: 1,
            score: 3.05,
            percentage: 76.26,
            combinedPercentage: 76.26,
            passed: false,
            missedQuestions: [
                { id: "q2", text: "When are quiet hours?", sourceQuote: "Quiet hours are 9:00 PM to 7:00 AM." },
                {
                    id: "q5",
                    text: "Which pets are welcome?",
                    sourceQuote: "Dogs up to 15 kg are welcome for a $30 per stay fee",
                },
            ],
        });
    });

    it("returns the stored result when the attempt is submitted again", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");
        const first = await (await postSubmit(server.url, attemptId, MISSED_TWO)).json();

        const response = await postSubmit(server.url, attemptId, PINE_COURT_CORRECT);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(first);
    });

    it("answers 422 when the answers skip a question of the attempt", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");

        const response = await postSubmit(server.url, attemptId, PINE_COURT_CORRECT.slice(1));

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: "The answers must cover exactly the questions of the attempt" });
    });

    it("answers 422 for an option the question does not have", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");

        const response = await postSubmit(server.url, attemptId, answerWith({ q1: ["Z"] }));

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: "Unknown option id: Z" });
    });

    it("answers 400 when a question is answered twice", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");

        const response = await postSubmit(server.url, attemptId, [...PINE_COURT_CORRECT, PINE_COURT_CORRECT[0]!]);

        expect(response.status).toBe(400);
    });

    it("answers 404 for an unknown attempt", async () => {
        server = await startQuizServer();

        const response = await postSubmit(server.url, "missing", PINE_COURT_CORRECT);

        expect(response.status).toBe(404);
    });
});

describe("POST /attempts/:attemptId/retake", () => {
    it("starts a retake with only the missed questions, then passes on the combined result", async () => {
        server = await startQuizServer();
        const firstId = await submitFirst(server.url, "guest-demo-1");

        const retakeResponse = await postRetake(server.url, firstId);
        const retake = await retakeResponse.json();
        const result = await (await postSubmit(server.url, retake.attemptId, answerWith({}, ["q2", "q5"]))).json();

        expect(retakeResponse.status).toBe(201);
        expect(retake).toMatchObject({ attemptNumber: 2, quizVersion: 1 });
        expect(retake.questions.map(({ id }: { id: string }) => id)).toEqual(["q2", "q5"]);
        expect(result).toMatchObject({ attemptNumber: 2, combinedPercentage: 100, passed: true, missedQuestions: [] });
    });

    it("answers 409 before the attempt is submitted", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");

        const response = await postRetake(server.url, attemptId);

        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({ error: `Attempt ${attemptId} is not submitted yet` });
    });

    it("answers 409 when nothing was missed", async () => {
        server = await startQuizServer();
        const attemptId = await startGuest(server.url, "guest-demo-1");
        await postSubmit(server.url, attemptId, PINE_COURT_CORRECT);

        const response = await postRetake(server.url, attemptId);

        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({ error: `Attempt ${attemptId} has no missed question to retake` });
    });

    it("answers 409 after the third attempt", async () => {
        server = await startQuizServer();
        const firstId = await submitFirst(server.url, "guest-demo-1");
        const second = await (await postRetake(server.url, firstId)).json();
        await postSubmit(server.url, second.attemptId, answerWith({ q2: ["B"] }, ["q2", "q5"]));
        const third = await (await postRetake(server.url, second.attemptId)).json();
        await postSubmit(server.url, third.attemptId, answerWith({ q2: ["B"] }, ["q2"]));

        const response = await postRetake(server.url, third.attemptId);

        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({ error: "A guest has at most 3 attempts per quiz version" });
    });

    it("answers 404 for an unknown attempt", async () => {
        server = await startQuizServer();

        const response = await postRetake(server.url, "missing");

        expect(response.status).toBe(404);
    });
});
