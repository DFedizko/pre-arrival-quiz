import { buildApp } from "./adapters/http/build-app.ts";
import { LangfuseTracing } from "./adapters/observability/langfuse-tracing.ts";
import { createUseCases } from "./composition.ts";

const DEFAULT_PORT = 3000;
const SHUTDOWN_SIGNALS = ["SIGINT", "SIGTERM"] as const;

const tracing = LangfuseTracing.start(process.env);
const app = buildApp(createUseCases(process.env.DATABASE_PATH || undefined), { logger: true });

const shutDown = async () => {
    await app.close();
    await tracing.shutdown();
};

SHUTDOWN_SIGNALS.forEach((signal) => process.once(signal, shutDown));

await app.listen({ port: Number(process.env.PORT ?? DEFAULT_PORT) });
