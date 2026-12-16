import { z } from "zod";
import type { SubmitAttemptInput } from "../use-cases/submit-attempt.ts";

const answerSchema = z.object({
    questionId: z.string().trim().nonempty(),
    optionIds: z.array(z.string().trim().nonempty()),
});

export const submitAttemptInputSchema = z.object({
    attemptId: z.string().trim().nonempty(),
    answers: z
        .array(answerSchema)
        .refine(
            (answers) => new Set(answers.map(({ questionId }) => questionId)).size === answers.length,
            "Answer each question only once",
        ),
}) satisfies z.ZodType<SubmitAttemptInput>;
