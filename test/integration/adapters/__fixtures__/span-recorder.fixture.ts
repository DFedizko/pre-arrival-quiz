import { InMemorySpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { LangfuseTracing } from "../../../../src/adapters/observability/langfuse-tracing.ts";
import type { HouseRules } from "../../../../src/domain/house-rules.ts";

const METADATA_PREFIX = "langfuse.observation.metadata";

export const tracedMetadata = ({ sourceUrl, contentHash }: HouseRules, fallbackHop: number) => ({
    [`${METADATA_PREFIX}.houseRulesUrl`]: JSON.stringify(sourceUrl),
    [`${METADATA_PREFIX}.houseRulesHash`]: JSON.stringify(contentHash),
    [`${METADATA_PREFIX}.fallbackHop`]: JSON.stringify(fallbackHop),
});

export class SpanRecorder {
    static readonly LANGFUSE_KEYS = {
        LANGFUSE_PUBLIC_KEY: "pk-lf-test",
        LANGFUSE_SECRET_KEY: "sk-lf-test",
        LANGFUSE_BASE_URL: "http://127.0.0.1:9",
    };
    static readonly AI_SDK_INTEGRATIONS = "AI_SDK_TELEMETRY_INTEGRATIONS";

    private exporter = new InMemorySpanExporter();
    private tracing: LangfuseTracing | undefined;

    start(environment: NodeJS.ProcessEnv = SpanRecorder.LANGFUSE_KEYS): LangfuseTracing {
        this.exporter = new InMemorySpanExporter();
        this.tracing = LangfuseTracing.start(environment, new SimpleSpanProcessor(this.exporter));
        return this.tracing;
    }

    get attributes() {
        return this.exporter.getFinishedSpans().map((span) => span.attributes);
    }

    get traceIds(): Set<string> {
        return new Set(this.exporter.getFinishedSpans().map((span) => span.spanContext().traceId));
    }

    async stop(): Promise<void> {
        await this.tracing?.shutdown();
        Reflect.deleteProperty(globalThis, SpanRecorder.AI_SDK_INTEGRATIONS);
        this.exporter.reset();
    }
}
