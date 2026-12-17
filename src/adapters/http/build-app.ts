import Fastify, { type FastifyServerOptions } from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import { handleHttpError } from "./handle-http-error.ts";
import { type AttemptRoutesOptions, attemptRoutes } from "./routes/attempt-routes.ts";
import { type BuildingRoutesOptions, buildingRoutes } from "./routes/building-routes.ts";
import { healthRoutes } from "./routes/health-routes.ts";
import { pageRoutes } from "./routes/page-routes.ts";
import { type QuizRoutesOptions, quizRoutes } from "./routes/quiz-routes.ts";
import { type ReportRoutesOptions, reportRoutes } from "./routes/report-routes.ts";

export type UseCases = AttemptRoutesOptions & ReportRoutesOptions & BuildingRoutesOptions & QuizRoutesOptions;

export const buildApp = (
    { generateQuiz, generateQuizFromPastMistakes, getMostMissedReport, listBuildings, ...attemptUseCases }: UseCases,
    options: FastifyServerOptions = {},
) => {
    const app = Fastify(options);
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.setErrorHandler(handleHttpError);
    app.register(healthRoutes);
    app.register(pageRoutes);
    app.register(buildingRoutes, { listBuildings });
    app.register(quizRoutes, { generateQuiz, generateQuizFromPastMistakes });
    app.register(attemptRoutes, attemptUseCases);
    app.register(reportRoutes, { getMostMissedReport });
    return app;
};
