import { z } from "zod";
import type { StartAttemptInput } from "../use-cases/start-attempt.ts";

export const startAttemptInputSchema = z.object({
    buildingId: z.string().trim().nonempty(),
    guestReference: z.string().trim().nonempty(),
}) satisfies z.ZodType<StartAttemptInput>;
