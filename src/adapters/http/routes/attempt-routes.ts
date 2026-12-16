import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { getAttemptInputSchema } from "../../../application/schemas/get-attempt-input-schema.ts";
import { startAttemptInputSchema } from "../../../application/schemas/start-attempt-input-schema.ts";
import { startRetakeInputSchema } from "../../../application/schemas/start-retake-input-schema.ts";
import { submitAttemptInputSchema } from "../../../application/schemas/submit-attempt-input-schema.ts";
import type { GetAttempt } from "../../../application/use-cases/get-attempt.ts";
import type { StartAttempt } from "../../../application/use-cases/start-attempt.ts";
import type { StartRetake } from "../../../application/use-cases/start-retake.ts";
import type { SubmitAttempt } from "../../../application/use-cases/submit-attempt.ts";
import { HTTP_STATUS } from "../http-status.ts";

export type AttemptRoutesOptions = {
    readonly startAttempt: StartAttempt;
    readonly getAttempt: GetAttempt;
    readonly submitAttempt: SubmitAttempt;
    readonly startRetake: StartRetake;
};

const startAttemptParams = startAttemptInputSchema.pick({ buildingId: true });
const startAttemptBody = startAttemptInputSchema.pick({ guestReference: true });
const submitAttemptParams = submitAttemptInputSchema.pick({ attemptId: true });
const submitAttemptBody = submitAttemptInputSchema.pick({ answers: true });

export const attemptRoutes: FastifyPluginAsyncZod<AttemptRoutesOptions> = async (
    app,
    { startAttempt, getAttempt, submitAttempt, startRetake },
) => {
    app.post(
        "/buildings/:buildingId/attempts",
        { schema: { params: startAttemptParams, body: startAttemptBody } },
        async (request, reply) =>
            reply.code(HTTP_STATUS.CREATED).send(await startAttempt.execute({ ...request.params, ...request.body })),
    );
    app.get("/attempts/:attemptId", { schema: { params: getAttemptInputSchema } }, async (request) =>
        getAttempt.execute(request.params),
    );
    app.post(
        "/attempts/:attemptId/submit",
        { schema: { params: submitAttemptParams, body: submitAttemptBody } },
        async (request) => submitAttempt.execute({ ...request.params, ...request.body }),
    );
    app.post("/attempts/:attemptId/retake", { schema: { params: startRetakeInputSchema } }, async (request, reply) =>
        reply.code(HTTP_STATUS.CREATED).send(await startRetake.execute(request.params)),
    );
};
