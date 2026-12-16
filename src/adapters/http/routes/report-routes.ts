import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { getMostMissedReportInputSchema } from "../../../application/schemas/get-most-missed-report-input-schema.ts";
import type { GetMostMissedReport } from "../../../application/use-cases/get-most-missed-report.ts";

export type ReportRoutesOptions = {
    readonly getMostMissedReport: GetMostMissedReport;
};

export const reportRoutes: FastifyPluginAsyncZod<ReportRoutesOptions> = async (app, { getMostMissedReport }) => {
    app.get(
        "/buildings/:buildingId/most-missed",
        { schema: { params: getMostMissedReportInputSchema } },
        async (request) => getMostMissedReport.execute(request.params),
    );
};
