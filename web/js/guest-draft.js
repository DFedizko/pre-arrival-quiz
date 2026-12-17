const DRAFT_PREFIX = "quiz-draft:";

const draftKey = (attemptId) => `${DRAFT_PREFIX}${attemptId}`;

const ignoreFailure = (action, fallback) => {
    try {
        return action();
    } catch {
        return fallback;
    }
};

const toEntry = ({ questionId, optionIds }) => [questionId, optionIds];

const isAnswered = ({ optionIds }) => optionIds.length > 0;

export const saveDraft = (storage, attemptId, answers) => {
    const answered = answers.filter(isAnswered);
    ignoreFailure(() =>
        answered.length > 0
            ? storage.setItem(draftKey(attemptId), JSON.stringify(Object.fromEntries(answered.map(toEntry))))
            : storage.removeItem(draftKey(attemptId)),
    );
};

export const clearDraft = (storage, attemptId) => {
    ignoreFailure(() => storage.removeItem(draftKey(attemptId)));
};

const isPlainObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

const readDraft = (storage, attemptId) =>
    ignoreFailure(() => JSON.parse(storage.getItem(draftKey(attemptId)) ?? "{}"), {});

const knownOptionIds = (question, saved) =>
    Array.isArray(saved) ? saved.filter((optionId) => question.options.some(({ id }) => id === optionId)) : [];

const limitToQuestionType = (question, optionIds) => (question.multipleAnswer ? optionIds : optionIds.slice(0, 1));

const restoreQuestion = (question, draft) => ({
    questionId: question.id,
    optionIds: limitToQuestionType(question, knownOptionIds(question, draft[question.id])),
});

export const loadDraft = (storage, attemptId, questions) => {
    const draft = readDraft(storage, attemptId);
    if (!isPlainObject(draft)) return [];
    return questions.map((question) => restoreQuestion(question, draft)).filter(isAnswered);
};
