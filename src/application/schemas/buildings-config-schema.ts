import { z } from "zod";
import type { Building } from "../../domain/building.ts";

const HTTP_PROTOCOL = /^https?$/;

const requireText = () => z.string().trim().nonempty();

const hasUniqueIds = (buildings: readonly Building[]) =>
    new Set(buildings.map((building) => building.id)).size === buildings.length;

export const buildingsConfigSchema = z
    .array(
        z.object({
            id: requireText(),
            name: requireText(),
            houseRulesUrl: z.url({ protocol: HTTP_PROTOCOL }),
        }),
    )
    .nonempty()
    .refine(hasUniqueIds, "Building ids must be unique") satisfies z.ZodType<readonly Building[]>;
