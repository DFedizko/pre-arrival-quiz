import { LangfuseSpanProcessor } from "@langfuse/otel";
import { LangfuseVercelAiSdkIntegration } from "@langfuse/vercel-ai-sdk";
import type { SpanProcessor } from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { registerTelemetry } from "ai";

export class LangfuseTracing {
    static readonly TRACER_NAME = "pre-arrival-quiz";

    constructor(private readonly provider?: NodeTracerProvider) {}

    static start(environment: NodeJS.ProcessEnv, spanProcessor?: SpanProcessor): LangfuseTracing {
        const { LANGFUSE_PUBLIC_KEY: publicKey, LANGFUSE_SECRET_KEY: secretKey } = environment;
        if (!publicKey || !secretKey) return new LangfuseTracing();
        const provider = new NodeTracerProvider({
            spanProcessors: [
                spanProcessor ??
                    new LangfuseSpanProcessor({
                        publicKey,
                        secretKey,
                        baseUrl: environment.LANGFUSE_BASE_URL || undefined,
                    }),
            ],
        });
        registerTelemetry(
            new LangfuseVercelAiSdkIntegration({ tracer: provider.getTracer(LangfuseTracing.TRACER_NAME) }),
        );
        return new LangfuseTracing(provider);
    }

    get isEnabled(): boolean {
        return this.provider !== undefined;
    }

    async shutdown(): Promise<void> {
        await this.provider?.shutdown();
    }
}
