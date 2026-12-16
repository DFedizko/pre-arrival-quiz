import { z } from "zod";
import type { GetAttemptInput } from "../use-cases/get-attempt.ts";

export const getAttemptInputSchema = z.object({
    attemptId: z.string().trim().nonempty(),
}) satisfies z.ZodType<GetAttemptInput>;
