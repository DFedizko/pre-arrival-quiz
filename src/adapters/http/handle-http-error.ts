import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { AttemptAlreadySubmittedError } from "../../application/errors/attempt-already-submitted-error.ts";
import { AttemptNotFoundError } from "../../application/errors/attempt-not-found-error.ts";
import { BuildingNotFoundError } from "../../application/errors/building-not-found-error.ts";
import { NoCommonMistakesError } from "../../application/errors/no-common-mistakes-error.ts";
import { NotEnoughFirstAttemptsError } from "../../application/errors/not-enough-first-attempts-error.ts";
import { QuizUnavailableError } from "../../application/errors/quiz-unavailable-error.ts";
import { AttemptLimitReachedError } from "../../domain/errors/attempt-limit-reached-error.ts";
import { AttemptNotSubmittedError } from "../../domain/errors/attempt-not-submitted-error.ts";
import { DomainError } from "../../domain/errors/domain-error.ts";
import { NothingToRetakeError } from "../../domain/errors/nothing-to-retake-error.ts";
import { HTTP_STATUS } from "./http-status.ts";

export const QUIZ_UNAVAILABLE_MESSAGE = "quiz not available yet";
export const INTERNAL_ERROR_MESSAGE = "internal server error";

const NOT_FOUND_ERRORS = [BuildingNotFoundError, AttemptNotFoundError];
const CONFLICT_ERRORS = [
    AttemptAlreadySubmittedError,
    AttemptNotSubmittedError,
    AttemptLimitReachedError,
    NothingToRetakeError,
    NotEnoughFirstAttemptsError,
    NoCommonMistakesError,
];

const isOneOf = (error: Error, errorClasses: readonly (abstract new (...args: never[]) => Error)[]) =>
    errorClasses.some((errorClass) => error instanceof errorClass);

const statusOf = (error: FastifyError): number => {
    if (isOneOf(error, NOT_FOUND_ERRORS)) return HTTP_STATUS.NOT_FOUND;
    if (isOneOf(error, CONFLICT_ERRORS)) return HTTP_STATUS.CONFLICT;
    if (error instanceof DomainError) return HTTP_STATUS.UNPROCESSABLE_CONTENT;
    return error.statusCode ?? HTTP_STATUS.INTERNAL_SERVER_ERROR;
};

const describeError = (error: FastifyError) => {
    if (error instanceof NotEnoughFirstAttemptsError) {
        const { name: reason, message, firstAttempts, minimum } = error;
        return { error: message, reason, firstAttempts, minimum };
    }
    if (error instanceof NoCommonMistakesError) return { error: error.message, reason: error.name };
    return { error: error.message };
};

export const handleHttpError = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof QuizUnavailableError) {
        request.log.warn(error);
        return reply.code(HTTP_STATUS.SERVICE_UNAVAILABLE).send({ error: QUIZ_UNAVAILABLE_MESSAGE });
    }
    const statusCode = statusOf(error);
    if (statusCode < HTTP_STATUS.INTERNAL_SERVER_ERROR) return reply.code(statusCode).send(describeError(error));
    request.log.error(error);
    return reply.code(HTTP_STATUS.INTERNAL_SERVER_ERROR).send({ error: INTERNAL_ERROR_MESSAGE });
};
