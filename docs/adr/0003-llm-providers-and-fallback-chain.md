---
status: accepted
date: 2026-12-16
---

# LLM providers and fallback chain

## Context and Problem Statement

Quiz generation and the grounding judge need LLMs that return strict structured output. The project runs on
free tiers, which have tight rate limits and occasional outages. Which models do we use, and what happens when
one is unavailable?

## Decision Drivers

- Best quality available on a free tier.
- Strict JSON-schema structured output.
- Free-tier limits: Groq allows 10 requests/min, 100 requests/day, 8K tokens/min and 200K tokens/day per
  model; OpenRouter free allows 20 requests/min and 50 requests/day without credits.
- A Groq outage must not stop quiz generation.
- The judge must never be the model that generated the questions.
- Every call has a timeout (CLAUDE.md LLM rules).

## Considered Options

- A single model with no fallback
- A chain across Groq models, then OpenRouter, then the database

## Decision Outcome

Chosen option: "A chain across Groq models, then OpenRouter, then the database", in this order:

1. Primary: Groq `openai/gpt-oss-120b`: best free quality, strict JSON-schema output, fast.
2. Fallback 1: Groq `qwen/qwen3.8-27b`: its own per-model rate limits, strict structured output.
3. Fallback 2: OpenRouter `z-ai/glm-5.3:free`: a different provider, covers a Groq outage.
4. Last resort: the last approved quiz for that building from the database, with no LLM call.

The judge for grounding checks is Groq `qwen/qwen3.8-27b`, never the model that generated the quiz. Every
call has a timeout; a timeout moves to the next step of the chain. API keys come from environment variables
listed by name in `.env.example`.

### Consequences

- Good, because per-model rate limits on Groq give a second budget before leaving the provider.
- Good, because a second provider covers a Groq outage.
- Good, because a guest still gets a quiz when every model fails, as long as one was approved before.
- Bad, because quiz quality varies with the model that answered.
- Bad, because a building with no approved quiz yet has no last resort.

## Pros and Cons of the Options

### A single model with no fallback

- Good, because it is the simplest.
- Bad, because a rate limit or outage stops quiz generation.

### A chain across Groq models, then OpenRouter, then the database

- Good, because each step covers a different failure: rate limit, provider outage, no LLM at all.
- Bad, because there are more models to test the prompts against.
