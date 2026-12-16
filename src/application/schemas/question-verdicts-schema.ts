import { z } from "zod";

export const questionVerdictsSchema = z.object({
    verdicts: z.array(
        z.object({
            index: z.number().int().nonnegative(),
            supported: z.boolean(),
            reason: z.string(),
        }),
    ),
});

export type QuestionVerdicts = z.infer<typeof questionVerdictsSchema>;
