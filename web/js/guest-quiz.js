import { el } from "./dom.js";

const inputTypeOf = (question) => (question.multipleAnswer ? "checkbox" : "radio");

const renderOption = (question, option) => {
    const id = `${question.id}-${option.id}`;
    return el("li", {}, [
        el("input", { type: inputTypeOf(question), id, name: question.id, value: option.id }),
        el("label", { for: id, text: option.text }),
    ]);
};

const renderQuestion = (question, index, questions) => {
    const hintId = `${question.id}-hint`;
    return el("li", { class: "question" }, [
        el("fieldset", { "aria-describedby": question.multipleAnswer ? hintId : undefined }, [
            el("legend", {}, [
                el("span", { class: "question__count", text: `Question ${index + 1} of ${questions.length}` }),
                el("span", { class: "question__text", text: question.text }),
            ]),
            question.multipleAnswer
                ? el("p", { class: "question__hint", id: hintId, text: "Select all that apply." })
                : null,
            el(
                "ul",
                { class: "options" },
                question.options.map((option) => renderOption(question, option)),
            ),
        ]),
    ]);
};

export const renderQuestions = (list, questions) => {
    list.replaceChildren(...questions.map(renderQuestion));
};

const selectedIn = (form, question) =>
    [...form.querySelectorAll(`input[name="${CSS.escape(question.id)}"]:checked`)].map((input) => input.value);

export const collectAnswers = (form, questions) =>
    questions.map((question) => ({ questionId: question.id, optionIds: selectedIn(form, question) }));

export const countAnswered = (answers) => answers.filter(({ optionIds }) => optionIds.length > 0).length;

const questionOf = (form, questionId) =>
    form.querySelector(`input[name="${CSS.escape(questionId)}"]`).closest(".question");

const markQuestion = (form, { questionId, optionIds }) => {
    questionOf(form, questionId).classList.toggle("question--unanswered", optionIds.length === 0);
};

export const markUnanswered = (form, answers) => {
    answers.forEach((answer) => markQuestion(form, answer));
    const missing = answers.find(({ optionIds }) => optionIds.length === 0);
    return missing ? questionOf(form, missing.questionId) : null;
};

const checkOption = (form, questionId, optionId) => {
    const input = form.querySelector(`input[name="${CSS.escape(questionId)}"][value="${CSS.escape(optionId)}"]`);
    if (input) input.checked = true;
};

export const restoreAnswers = (form, answers) => {
    answers.forEach(({ questionId, optionIds }) =>
        optionIds.forEach((optionId) => checkOption(form, questionId, optionId)),
    );
};
