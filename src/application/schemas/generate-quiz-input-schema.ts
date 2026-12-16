import { z } from "zod";
import type { GenerateQuizInput } from "../use-cases/generate-quiz.ts";

export const generateQuizInputSchema = z.object({
    buildingId: z.string().trim().nonempty(),
}) satisfies z.ZodType<GenerateQuizInput>;
