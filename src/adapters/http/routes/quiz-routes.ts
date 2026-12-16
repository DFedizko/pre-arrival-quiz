import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { generateQuizInputSchema } from "../../../application/schemas/generate-quiz-input-schema.ts";
import type { GenerateQuiz } from "../../../application/use-cases/generate-quiz.ts";

export type QuizRoutesOptions = {
    readonly generateQuiz: GenerateQuiz;
};

export const quizRoutes: FastifyPluginAsyncZod<QuizRoutesOptions> = async (app, { generateQuiz }) => {
    app.post("/buildings/:buildingId/quiz", { schema: { params: generateQuizInputSchema } }, async (request) =>
        generateQuiz.execute(request.params),
    );
};
