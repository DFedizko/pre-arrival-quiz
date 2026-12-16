import { z } from "zod";
import { Question } from "../../domain/question.ts";
import { QuestionRisk } from "../../domain/question-risk.ts";
import { Quiz } from "../../domain/quiz.ts";

const MIN_CORRECT_OPTIONS = 1;

const requireText = () => z.string().trim().nonempty();

export const generatedQuizSchema = z.object({
    questions: z
        .array(
            z.object({
                text: requireText(),
                options: z.array(z.object({ id: requireText(), text: requireText() })).length(Question.OPTION_COUNT),
                correctOptionIds: z.array(requireText()).min(MIN_CORRECT_OPTIONS).max(Question.OPTION_COUNT),
                sourceQuote: requireText(),
                risk: z.enum(QuestionRisk),
            }),
        )
        .min(Quiz.MIN_QUESTIONS)
        .max(Quiz.MAX_QUESTIONS),
});

export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>;
