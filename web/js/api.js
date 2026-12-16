const JSON_HEADERS = { "content-type": "application/json" };
const NO_CONTENT = 204;

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const readError = async (response) => {
    const body = await response.json().catch(() => ({}));
    return new ApiError(response.status, body.error ?? response.statusText);
};

const send = async (method, path, body) => {
    const init = body === undefined ? { method } : { method, headers: JSON_HEADERS, body: JSON.stringify(body) };
    const response = await fetch(path, init).catch(() => {
        throw new ApiError(0, "network");
    });
    if (!response.ok) throw await readError(response);
    return response.status === NO_CONTENT ? undefined : response.json();
};

const encode = (value) => encodeURIComponent(value);

export const listBuildings = () => send("GET", "/buildings");

export const refreshQuiz = (buildingId) => send("POST", `/buildings/${encode(buildingId)}/quiz`);

export const startAttempt = (buildingId, guestReference) =>
    send("POST", `/buildings/${encode(buildingId)}/attempts`, { guestReference });

export const getAttempt = (attemptId) => send("GET", `/attempts/${encode(attemptId)}`);

export const submitAttempt = (attemptId, answers) => send("POST", `/attempts/${encode(attemptId)}/submit`, { answers });

export const startRetake = (attemptId) => send("POST", `/attempts/${encode(attemptId)}/retake`);

export const getMostMissed = (buildingId) => send("GET", `/buildings/${encode(buildingId)}/most-missed`);
