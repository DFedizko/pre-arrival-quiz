import Fastify, { type FastifyServerOptions } from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import type { GenerateQuiz } from "../../application/use-cases/generate-quiz.ts";
import { handleHttpError } from "./handle-http-error.ts";
import { type AttemptRoutesOptions, attemptRoutes } from "./routes/attempt-routes.ts";
import { type BuildingRoutesOptions, buildingRoutes } from "./routes/building-routes.ts";
import { healthRoutes } from "./routes/health-routes.ts";
import { pageRoutes } from "./routes/page-routes.ts";
import { quizRoutes } from "./routes/quiz-routes.ts";
import { type ReportRoutesOptions, reportRoutes } from "./routes/report-routes.ts";

export type UseCases = AttemptRoutesOptions &
    ReportRoutesOptions &
    BuildingRoutesOptions & {
        readonly generateQuiz: GenerateQuiz;
    };

export const buildApp = (
    { generateQuiz, getMostMissedReport, listBuildings, ...attemptUseCases }: UseCases,
    options: FastifyServerOptions = {},
) => {
    const app = Fastify(options);
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.setErrorHandler(handleHttpError);
    app.register(healthRoutes);
    app.register(pageRoutes);
    app.register(buildingRoutes, { listBuildings });
    app.register(quizRoutes, { generateQuiz });
    app.register(attemptRoutes, attemptUseCases);
    app.register(reportRoutes, { getMostMissedReport });
    return app;
};
