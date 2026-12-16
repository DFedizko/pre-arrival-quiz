---
status: accepted
date: 2026-12-16
---

# Trace LLM calls in Langfuse through OpenTelemetry

## Context and Problem Statement

Quiz generation and the judge call LLMs through a fallback chain (ADR 0003, 0004). When a quiz is wrong, slow or
falls back, nothing shows afterwards which model answered, with what prompt, output, tokens and latency, or which hop
failed and why. How do we make every LLM call inspectable after the fact, without changing how the app runs for
someone who has no observability account?

## Decision Drivers

- Every generation and judge call traced: model, prompt, output, tokens, latency, errors, fallback hop.
- Optional: with no keys, the app runs exactly as before, with no errors and no network calls.
- Few moving parts: use the AI SDK's own telemetry (ADR 0001), no wrapper around each call.
- Tests never call Langfuse or a real LLM (ADR 0006).

## Considered Options

- Langfuse via OpenTelemetry: the AI SDK 7 telemetry integration `@langfuse/vercel-ai-sdk` and `@langfuse/otel`'s `LangfuseSpanProcessor`
- Langfuse's own tracing SDK (`@langfuse/tracing` `observe` / `startActiveObservation`) wrapped around each call
- Another OpenTelemetry backend (e.g. Grafana Tempo, Honeycomb) through a plain OTLP exporter
- Logging prompts and outputs with Fastify's logger

## Decision Outcome

Chosen option: "Langfuse via OpenTelemetry", because the AI SDK already emits OpenTelemetry spans for every call and
Langfuse reads them as LLM generations (model, tokens, cost, input and output), so the LLM adapters only add a
`functionId` and metadata to `generateText`.

- `src/adapters/observability/langfuse-tracing.ts` (`LangfuseTracing`) starts a `NodeTracerProvider` with the
  `LangfuseSpanProcessor` and registers `LangfuseVercelAiSdkIntegration` with the AI SDK's `registerTelemetry`. It
  sets no OpenTelemetry globals. No port: tracing is wired at composition, the application layer does not know it.
- `src/index.ts` starts it before the app and shuts it down (flushing spans) after the app closes on SIGINT/SIGTERM.
- It turns on only when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are set; `LANGFUSE_BASE_URL` picks the region
  or a self-hosted server (default `https://cloud.langfuse.com`).
- Generation calls use `functionId` `generate-quiz`, judge calls `judge-questions`; both add `houseRulesUrl`,
  `houseRulesHash` and `fallbackHop` as metadata through `runtimeContext` and `includeRuntimeContext`.

### Consequences

- Good, because a run can be inspected in Langfuse: one trace per LLM call, with the model, prompt, output, tokens,
  latency and errors, and the fallback hop as metadata.
- Good, because without keys nothing starts: no spans, no network, same behaviour as before.
- Good, because tests check the spans with OpenTelemetry's in-memory exporter and mocked models.
- Bad, because prompts and outputs (house rules, generated questions) are sent to a third party; all content is
  synthetic today, and `recordInputs` / `recordOutputs` can turn this off.
- Bad, because trace names are the AI SDK's `invoke_agent <model>`: the Langfuse integration does not expose the AI
  SDK's span-naming option, so the function id is in `gen_ai.agent.name` instead of the trace name.
- Bad, because the building id and quiz version are not on the traces: the LLM ports receive only the house rules.
- Neutral, because `@langfuse/otel` 6 requires `@opentelemetry/*-otlp-*` below 0.300, so those stay on 0.223 until
  Langfuse widens its range.

### Confirmation

`test/integration/adapters/observability/langfuse-tracing.test.ts` and the LLM adapter tests check, with an in-memory
span exporter, that tracing stays off without keys and that calls carry the expected `functionId` and metadata.

## Pros and Cons of the Options

### Langfuse via OpenTelemetry

- Good, because it reuses the AI SDK's built-in telemetry: no change to how calls are made.
- Good, because it is vendor-neutral underneath: another OTLP backend only swaps the span processor.
- Bad, because it adds OpenTelemetry packages with tight peer ranges.

### Langfuse's own tracing SDK around each call

- Good, because trace names, user and session ids are set directly.
- Bad, because every LLM call gets wrapped by hand: an extra layer the AI SDK already provides.

### Another OpenTelemetry backend

- Good, because it is general-purpose tracing.
- Bad, because generic backends don't show prompts, outputs, tokens and costs as LLM generations.

### Logging with Fastify's logger

- Good, because nothing is added.
- Bad, because logs show no call tree, tokens or latency per model, and full prompts would flood them.

## More Information

- Langfuse, Vercel AI SDK integration: https://langfuse.com/integrations/frameworks/vercel-ai-sdk
- AI SDK telemetry: `node_modules/ai/docs/03-ai-sdk-core/60-telemetry.mdx`
- Langfuse docs MCP server (`.mcp.json`) and the official `langfuse` agent skill (`.claude/skills/langfuse`) are
  installed for agents working on this.
