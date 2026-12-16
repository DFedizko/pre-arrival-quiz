import { SimpleSpanProcessor, InMemorySpanExporter } from "@opentelemetry/sdk-trace-base";
import { generateText } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LangfuseTracing } from "../../../../src/adapters/observability/langfuse-tracing.ts";
import { SpanRecorder } from "../__fixtures__/span-recorder.fixture.ts";
import { answeringModel } from "../llm/__stubs__/quiz-models.stub.ts";

const recorder = new SpanRecorder();

const askModel = () =>
    generateText({
        model: answeringModel("first", "Quiet hours start at 9 PM."),
        prompt: "When do quiet hours start?",
        telemetry: { functionId: "answer-question" },
    });

describe("LangfuseTracing", () => {
    afterEach(() => recorder.stop());

    it("stays off without the Langfuse keys", async () => {
        const tracing = recorder.start({});

        await askModel();

        expect(tracing.isEnabled).toBe(false);
        expect(recorder.attributes).toHaveLength(0);
    });

    it("stays off when only one of the keys is set", () => {
        const tracing = recorder.start({ LANGFUSE_PUBLIC_KEY: SpanRecorder.LANGFUSE_KEYS.LANGFUSE_PUBLIC_KEY });

        expect(tracing.isEnabled).toBe(false);
    });

    it("records every AI SDK call in one trace once the keys are set", async () => {
        const tracing = recorder.start();

        await askModel();

        expect(tracing.isEnabled).toBe(true);
        expect(recorder.traceIds.size).toBe(1);
        expect(recorder.attributes).toEqual(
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
        const processor = new SimpleSpanProcessor(new InMemorySpanExporter());
        const flush = vi.spyOn(processor, "shutdown");
        const tracing = LangfuseTracing.start(SpanRecorder.LANGFUSE_KEYS, processor);

        await tracing.shutdown();

        expect(flush).toHaveBeenCalledOnce();
    });

    it("shuts down without error when tracing is off", async () => {
        const tracing = recorder.start({});

        await expect(tracing.shutdown()).resolves.toBeUndefined();
    });
});
