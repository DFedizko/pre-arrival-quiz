import { z } from "zod";
import type { GenerateQuizFromPastMistakesInput } from "../use-cases/generate-quiz-from-past-mistakes.ts";

export const pastMistakesInputSchema = z.object({
    buildingId: z.string().trim().nonempty(),
}) satisfies z.ZodType<GenerateQuizFromPastMistakesInput>;
