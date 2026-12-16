---
status: accepted
date: 2026-12-16
---

# TDD with a full test pyramid and mocked adapters

## Context and Problem Statement

Scoring and generation validation must be exact (CLAUDE.md business rules), and the app depends on LLMs that
are slow, rate-limited and non-deterministic. How do we test the app so that it is trustworthy, fast, and
never depends on a real model?

## Decision Drivers

- Scoring and generation validation are written test-first (CLAUDE.md workflow).
- Tests must be deterministic and free: no real LLM calls.
- Validation must be tested against malformed output, which a real model rarely produces on demand.
- The REST API must be tested end to end.

## Considered Options

- Unit tests only
- End-to-end tests against real services
- TDD with a full test pyramid and fake adapters behind the ports

## Decision Outcome

Chosen option: "TDD with a full test pyramid and fake adapters behind the ports". Tests are written first.

- Unit tests cover the pure domain: scoring, weights, validation, grounding.
- Integration tests cover the adapters: the SQLite repository, house-rules fetching against `fixtures/`, and
  the AI SDK adapter with a mocked model.
- End-to-end tests drive the REST API with in-memory or fake adapters swapped in through the hexagonal ports
  (ADR-0003).
- No test ever calls a real LLM API. The fake generator can return malformed output on purpose to test
  validation.

### Consequences

- Good, because every layer has the kind of test that fits it.
- Good, because tests are fast, free and deterministic.
- Good, because failure paths (malformed output, timeouts) are tested on purpose.
- Bad, because a change in a real provider's behaviour is not caught by the test suite.

## Pros and Cons of the Options

### Unit tests only

- Good, because they are fast and simple.
- Bad, because adapters and the API are never tested.

### End-to-end tests against real services

- Good, because they test the real thing.
- Bad, because they are slow, flaky, use rate-limited quota and cannot produce malformed output on demand.

### TDD with a full test pyramid and fake adapters behind the ports

- Good, because it tests every layer without real services.
- Bad, because fakes must be kept in line with the ports they replace.
