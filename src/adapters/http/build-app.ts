import Fastify, { type FastifyServerOptions } from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import type { GenerateQuiz } from "../../application/use-cases/generate-quiz.ts";
import { handleHttpError } from "./handle-http-error.ts";
import { type AttemptRoutesOptions, attemptRoutes } from "./routes/attempt-routes.ts";
import { healthRoutes } from "./routes/health-routes.ts";
import { quizRoutes } from "./routes/quiz-routes.ts";

export type UseCases = AttemptRoutesOptions & {
    readonly generateQuiz: GenerateQuiz;
};

export const buildApp = ({ generateQuiz, ...attemptUseCases }: UseCases, options: FastifyServerOptions = {}) => {
    const app = Fastify(options);
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.setErrorHandler(handleHttpError);
    app.register(healthRoutes);
    app.register(quizRoutes, { generateQuiz });
    app.register(attemptRoutes, attemptUseCases);
    return app;
};
