---
status: accepted
date: 2026-12-16
---

# Validate and ground every generated question

## Context and Problem Statement

LLM output can be malformed, partial, or wrong. A question that is not backed by the house rules would teach
a guest a rule the building does not have, and would put false data in the most-missed report. How do we make
sure only correct, supported questions reach a guest?

## Decision Drivers

- Never trust model output (CLAUDE.md LLM rules).
- A malformed or partial generation must never crash the quiz or reach the database.
- Every question must be supported by the house rules.
- The checks must be testable without a real LLM.

## Considered Options

- Trust the model's output as returned
- Schema validation only
- Schema validation, source-quote check and a judge model

## Decision Outcome

Chosen option: "Schema validation, source-quote check and a judge model". Every question passes three checks:

1. Schema: every LLM output is validated with Zod. Malformed output never crashes the app or reaches the
   database.
2. Source quote: each question carries a `sourceQuote`, and code verifies it is present in the fetched house
   rules, after normalizing whitespace and Markdown emphasis.
3. Judge: a second model checks that the marked answers follow from the quote and that the distractors are
   wrong. The judge is never the generating model (ADR-0004).

A question that fails any check is dropped and never shown to a guest. What happens when too few questions
survive (retry, fallback, or a shorter quiz) is to be decided in a later ADR.

### Consequences

- Good, because the schema and quote checks are pure code, covered by unit tests.
- Good, because a quote that is only paraphrased or invented is caught without trusting any model.
- Good, because the judge catches questions whose quote exists but whose answers do not follow from it.
- Bad, because the judge call doubles LLM usage against tight free-tier limits.
- Bad, because a strict quote match can drop a correct question whose quote differs only slightly.

## Pros and Cons of the Options

### Trust the model's output as returned

- Good, because it is the cheapest.
- Bad, because malformed output crashes the app and invented rules reach guests.

### Schema validation only

- Good, because the shape is always right.
- Bad, because a well-formed question can still be unsupported or have the wrong answer marked.

### Schema validation, source-quote check and a judge model

- Good, because each check catches a different failure: shape, grounding, correctness.
- Bad, because it costs one extra LLM call per quiz.
