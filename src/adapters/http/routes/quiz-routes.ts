import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { pastMistakesInputSchema } from "../../../application/schemas/generate-quiz-from-past-mistakes-input-schema.ts";
import { generateQuizInputSchema } from "../../../application/schemas/generate-quiz-input-schema.ts";
import type { GenerateQuiz } from "../../../application/use-cases/generate-quiz.ts";
import type { GenerateQuizFromPastMistakes } from "../../../application/use-cases/generate-quiz-from-past-mistakes.ts";

export type QuizRoutesOptions = {
    readonly generateQuiz: GenerateQuiz;
    readonly generateQuizFromPastMistakes: GenerateQuizFromPastMistakes;
};

export const quizRoutes: FastifyPluginAsyncZod<QuizRoutesOptions> = async (
    app,
    { generateQuiz, generateQuizFromPastMistakes },
) => {
    app.post("/buildings/:buildingId/quiz", { schema: { params: generateQuizInputSchema } }, async (request) =>
        generateQuiz.execute(request.params),
    );
    app.post(
        "/buildings/:buildingId/quiz/past-mistakes",
        { schema: { params: pastMistakesInputSchema } },
        async (request) => generateQuizFromPastMistakes.execute(request.params),
    );
};
