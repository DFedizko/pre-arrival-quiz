import type { QuestionOption } from "../../src/domain/question.ts";

export type AnswerBody = {
    readonly questionId: string;
    readonly optionIds: readonly string[];
};

type ShownQuestion = {
    readonly id: string;
    readonly text: string;
    readonly options: readonly QuestionOption[];
};

type GeneratedQuestion = {
    readonly text: string;
    readonly options: readonly QuestionOption[];
};

const textOf = (options: readonly QuestionOption[], id: string) => options.find((option) => option.id === id)?.text;

const toShownId = (generated: GeneratedQuestion | undefined, shown: ShownQuestion | undefined, id: string) => {
    const text = textOf(generated?.options ?? [], id);
    return shown?.options.find((option) => option.text === text)?.id ?? id;
};

const toShownAnswer = (
    generatedQuestions: readonly GeneratedQuestion[],
    shownQuestions: readonly ShownQuestion[],
    answer: AnswerBody,
): AnswerBody => {
    const shown = shownQuestions.find(({ id }) => id === answer.questionId);
    const generated = generatedQuestions.find(({ text }) => text === shown?.text);
    return { ...answer, optionIds: answer.optionIds.map((id) => toShownId(generated, shown, id)) };
};

export const toShownAnswers = (
    generatedQuestions: readonly GeneratedQuestion[],
    shownQuestions: readonly ShownQuestion[],
    answers: readonly AnswerBody[],
): AnswerBody[] => answers.map((answer) => toShownAnswer(generatedQuestions, shownQuestions, answer));
