---
status: accepted
date: 2026-12-16
---

# Use the Vercel AI SDK for LLM calls

## Context and Problem Statement

The app asks an LLM to generate a quiz from a building's house rules, then asks a second model (the judge) to
check the generated questions. Both calls must return structured output that we validate, must time out, and
must fall back to another model or provider when one fails. Which library do we use to call the models?

## Decision Drivers

- One structured generation plus one judge call, not a multi-step agent.
- Structured output checked against a Zod schema.
- A timeout on every call.
- Switching provider or model must be cheap, so the fallback chain stays simple.
- Few dependencies, working with TypeScript 7 and Node 26.

## Considered Options

- Vercel AI SDK (`ai` v7 with `@ai-sdk/groq` and `@openrouter/ai-sdk-provider`)
- Mastra
- LangChain.js
- Raw provider SDKs

## Decision Outcome

Chosen option: "Vercel AI SDK", because it covers exactly what the app needs with the fewest layers:
`generateObject` takes a Zod schema, `abortSignal` gives the timeout, and the provider and model are one
argument, so each fallback step is a one-line change.

### Consequences

- Good, because the fallback chain (ADR-0004) is a list of models passed to the same call.
- Good, because Mastra is built on the AI SDK, so moving to it later would not rewrite our prompts or schemas.
- Good, because Langfuse observability can be added later through its AI SDK integration (not part of this
  decision).
- Bad, because we write the small amount of orchestration (retries, fallback) ourselves.

## Pros and Cons of the Options

### Vercel AI SDK

- Good, because structured output with a Zod schema is built in.
- Good, because providers share one interface; Groq and OpenRouter both have providers.
- Good, because it is a small set of packages.

### Mastra

- Good, because it adds agents, workflows and memory on top of the AI SDK.
- Bad, because we do not need agents or workflows for one generation and one judge call.
- Bad, because it does not state support for TypeScript 7 or Node 26.

### LangChain.js

- Good, because it has many integrations.
- Bad, because it adds chains and abstractions we do not need, and more dependencies.

### Raw provider SDKs

- Good, because there is no extra layer.
- Bad, because each provider has its own API, so every fallback step needs its own code.
- Bad, because schema validation and timeouts would be rebuilt per provider.
