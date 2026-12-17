const STATUS = { OFFLINE: 0, BAD_REQUEST: 400, NOT_FOUND: 404, CONFLICT: 409, UNPROCESSABLE: 422, UNAVAILABLE: 503 };

const ATTEMPT_LIMIT_HINT = "at most";
const NOTHING_TO_RETAKE_HINT = "no missed question";
const ALREADY_SUBMITTED_HINT = "already submitted";

const CONFLICT_MESSAGES = [
    [
        ATTEMPT_LIMIT_HINT,
        "You have used all 3 tries for this quiz. That's fine: the front desk will go over these rules with you when you arrive.",
    ],
    [NOTHING_TO_RETAKE_HINT, "There is nothing left to retake: every question is answered right."],
    [ALREADY_SUBMITTED_HINT, "These answers were already sent. Here is the result we kept."],
];

const describeConflict = (message) =>
    CONFLICT_MESSAGES.find(([hint]) => message.includes(hint))?.[1] ??
    "This step isn't possible for this attempt any more.";

const DEFAULT_NOT_FOUND = "We couldn't find that. Check the reference and try again.";

export const describeError = (error, notFound = DEFAULT_NOT_FOUND) => {
    const status = error?.status;
    if (status === STATUS.OFFLINE) return "Can't reach the server. Check your connection and try again.";
    if (status === STATUS.UNAVAILABLE) return "The quiz isn't ready yet. Try again in a minute.";
    if (status === STATUS.NOT_FOUND) return notFound;
    if (status === STATUS.CONFLICT) return describeConflict(error.message);
    if (status === STATUS.UNPROCESSABLE) return "Answer every question before sending.";
    if (status === STATUS.BAD_REQUEST) return "Something in the form is missing. Fill in every field and try again.";
    return "Something went wrong on our side. Try again in a moment.";
};

const SERVER_ERROR = 500;
const SEND_OFFLINE = "No connection: your answers are saved on this device. Try sending again.";
const SEND_FAILED = "Something went wrong on our side. Your answers are saved on this device. Try sending again.";

export const isAlreadySubmitted = (error) =>
    error?.status === STATUS.CONFLICT && String(error.message).includes(ALREADY_SUBMITTED_HINT);

export const describeSendError = (error) => {
    const status = error?.status;
    if (status === STATUS.OFFLINE) return SEND_OFFLINE;
    if (status >= SERVER_ERROR) return SEND_FAILED;
    return describeError(error);
};
