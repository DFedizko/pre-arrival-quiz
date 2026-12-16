import { z } from "zod";
import type { StartRetakeInput } from "../use-cases/start-retake.ts";

export const startRetakeInputSchema = z.object({
    attemptId: z.string().trim().nonempty(),
}) satisfies z.ZodType<StartRetakeInput>;
