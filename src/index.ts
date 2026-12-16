import { buildApp } from "./adapters/http/build-app.ts";
import { createUseCases } from "./composition.ts";

const DEFAULT_PORT = 3000;
const SHUTDOWN_SIGNALS = ["SIGINT", "SIGTERM"] as const;

const app = buildApp(createUseCases(process.env.DATABASE_PATH || undefined), { logger: true });

SHUTDOWN_SIGNALS.forEach((signal) => process.once(signal, () => app.close()));

await app.listen({ port: Number(process.env.PORT ?? DEFAULT_PORT) });
