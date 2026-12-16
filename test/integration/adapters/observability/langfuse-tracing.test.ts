import { InMemorySpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { generateText } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LangfuseTracing } from "../../../../src/adapters/observability/langfuse-tracing.ts";
import { answeringModel } from "../llm/__stubs__/quiz-models.stub.ts";

const LANGFUSE_KEYS = {
    LANGFUSE_PUBLIC_KEY: "pk-lf-test",
    LANGFUSE_SECRET_KEY: "sk-lf-test",
    LANGFUSE_BASE_URL: "http://127.0.0.1:9",
};
const AI_SDK_INTEGRATIONS = "AI_SDK_TELEMETRY_INTEGRATIONS";

const exporter = new InMemorySpanExporter();
let tracing: LangfuseTracing | undefined;

const startTracing = (environment: NodeJS.ProcessEnv) => {
    tracing = LangfuseTracing.start(environment, new SimpleSpanProcessor(exporter));
    return tracing;
};

const askModel = () =>
    generateText({
        model: answeringModel("first", "Quiet hours start at 9 PM."),
        prompt: "When do quiet hours start?",
        telemetry: { functionId: "answer-question" },
    });

describe("LangfuseTracing", () => {
    afterEach(async () => {
        await tracing?.shutdown();
        Reflect.deleteProperty(globalThis, AI_SDK_INTEGRATIONS);
        exporter.reset();
    });

    it("stays off without the Langfuse keys", async () => {
        const started = startTracing({});

        await askModel();

        expect(started.isEnabled).toBe(false);
        expect(exporter.getFinishedSpans()).toHaveLength(0);
    });

    it("stays off when only one of the keys is set", () => {
        const started = startTracing({ LANGFUSE_PUBLIC_KEY: LANGFUSE_KEYS.LANGFUSE_PUBLIC_KEY });

        expect(started.isEnabled).toBe(false);
    });

    it("records every AI SDK call in one trace once the keys are set", async () => {
        const started = startTracing(LANGFUSE_KEYS);

        await askModel();

        const spans = exporter.getFinishedSpans();
        expect(started.isEnabled).toBe(true);
        expect(new Set(spans.map((span) => span.spanContext().traceId)).size).toBe(1);
        expect(spans.map((span) => span.attributes)).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ "gen_ai.agent.name": "answer-question" }),
                expect.objectContaining({
                    "gen_ai.operation.name": "chat",
                    "gen_ai.request.model": "first",
                    "gen_ai.usage.input_tokens": 10,
                    "gen_ai.usage.output_tokens": 20,
                }),
            ]),
        );
    });

    it("flushes its spans on shutdown", async () => {
        const processor = new SimpleSpanProcessor(exporter);
        const flush = vi.spyOn(processor, "shutdown");
        tracing = LangfuseTracing.start(LANGFUSE_KEYS, processor);

        await tracing.shutdown();

        expect(flush).toHaveBeenCalledOnce();
    });

    it("shuts down without error when tracing is off", async () => {
        const started = startTracing({});

        await expect(started.shutdown()).resolves.toBeUndefined();
    });
});
