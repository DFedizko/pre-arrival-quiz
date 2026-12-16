import { z } from "zod";
import { Question } from "../../domain/question.ts";
import { Quiz } from "../../domain/quiz.ts";

const MIN_CORRECT_OPTIONS = 1;
const MIN_TEXT_LENGTH = 1;

const nonEmptyText = () => z.string().trim().min(MIN_TEXT_LENGTH);

export const generatedOptionSchema = z.object({
    id: nonEmptyText(),
    text: nonEmptyText(),
});

type GeneratedQuestionShape = {
    readonly options: readonly z.infer<typeof generatedOptionSchema>[];
    readonly correctOptionIds: readonly string[];
};

const hasUniqueOptionIds = ({ options }: GeneratedQuestionShape) =>
    new Set(options.map((option) => option.id)).size === options.length;

const hasKnownCorrectIds = ({ options, correctOptionIds }: GeneratedQuestionShape) =>
    correctOptionIds.every((id) => options.some((option) => option.id === id));

export const generatedQuestionSchema = z
    .object({
        text: nonEmptyText(),
        options: z.array(generatedOptionSchema).length(Question.OPTION_COUNT),
        correctOptionIds: z.array(nonEmptyText()).min(MIN_CORRECT_OPTIONS).max(Question.OPTION_COUNT),
        sourceQuote: nonEmptyText(),
    })
    .refine(hasUniqueOptionIds, { message: "Option ids must be unique", path: ["options"] })
    .refine(hasKnownCorrectIds, { message: "Correct ids must be option ids", path: ["correctOptionIds"] });

export const generatedQuizSchema = z.object({
    questions: z.array(generatedQuestionSchema).min(Quiz.MIN_QUESTIONS).max(Quiz.MAX_QUESTIONS),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>;
