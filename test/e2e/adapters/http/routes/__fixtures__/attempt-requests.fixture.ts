import { PINE_COURT_QUESTIONS } from "../../../../../__fixtures__/generated-quizzes.fixture.ts";

export type AnswerBody = {
    readonly questionId: string;
    readonly optionIds: readonly string[];
};

export const PINE_COURT_CORRECT: readonly AnswerBody[] = PINE_COURT_QUESTIONS.map(({ correctOptionIds }, index) => ({
    questionId: `q${index + 1}`,
    optionIds: correctOptionIds,
}));

export const answerWith = (picks: Readonly<Record<string, readonly string[]>>, questionIds?: readonly string[]) =>
    PINE_COURT_CORRECT.filter(({ questionId }) => questionIds?.includes(questionId) ?? true).map((answer) => ({
        ...answer,
        optionIds: picks[answer.questionId] ?? answer.optionIds,
    }));

const sendJson = (url: string, body?: object) =>
    fetch(url, {
        method: "POST",
        ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });

export const postAttempt = (url: string, buildingId: string, guestReference: string) =>
    sendJson(`${url}/buildings/${buildingId}/attempts`, { guestReference });

export const getAttempt = (url: string, attemptId: string) => fetch(`${url}/attempts/${attemptId}`);

export const postSubmit = (url: string, attemptId: string, answers: readonly AnswerBody[]) =>
    sendJson(`${url}/attempts/${attemptId}/submit`, { answers });

export const postRetake = (url: string, attemptId: string) => sendJson(`${url}/attempts/${attemptId}/retake`);

export const startGuest = async (url: string, guestReference: string): Promise<string> => {
    const { attemptId } = await (await postAttempt(url, "pine-court", guestReference)).json();
    return attemptId;
};
