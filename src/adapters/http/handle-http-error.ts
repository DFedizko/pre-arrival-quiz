import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { BuildingNotFoundError } from "../../application/errors/building-not-found-error.ts";
import { QuizUnavailableError } from "../../application/errors/quiz-unavailable-error.ts";
import { HTTP_STATUS } from "./http-status.ts";

export const QUIZ_UNAVAILABLE_MESSAGE = "quiz not available yet";
export const INTERNAL_ERROR_MESSAGE = "internal server error";

export const handleHttpError = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof BuildingNotFoundError) return reply.code(HTTP_STATUS.NOT_FOUND).send({ error: error.message });
    if (error instanceof QuizUnavailableError) {
        request.log.warn(error);
        return reply.code(HTTP_STATUS.SERVICE_UNAVAILABLE).send({ error: QUIZ_UNAVAILABLE_MESSAGE });
    }
    const statusCode = error.statusCode ?? HTTP_STATUS.INTERNAL_SERVER_ERROR;
    if (statusCode < HTTP_STATUS.INTERNAL_SERVER_ERROR) return reply.code(statusCode).send({ error: error.message });
    request.log.error(error);
    return reply.code(HTTP_STATUS.INTERNAL_SERVER_ERROR).send({ error: INTERNAL_ERROR_MESSAGE });
};
