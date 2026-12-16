import { z } from "zod";
import type { GetMostMissedReportInput } from "../use-cases/get-most-missed-report.ts";

export const getMostMissedReportInputSchema = z.object({
    buildingId: z.string().trim().nonempty(),
}) satisfies z.ZodType<GetMostMissedReportInput>;
