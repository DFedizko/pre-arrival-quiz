---
status: accepted
date: 2026-12-16
---

# Hexagonal architecture at the volatile edges only

## Context and Problem Statement

The app fetches house rules, calls LLMs, scores answers, stores quizzes and attempts, and serves a REST API.
Some of these parts change often or must be replaced in tests (the LLM, the house-rules source, storage).
Others are stable rules (scoring, weights). How much structure do we put between them?

## Decision Drivers

- Scoring and validation must be pure and unit-tested (CLAUDE.md business rules).
- Tests must never call a real LLM, and must run against the fixtures instead of the network.
- Storage must be swappable: SQLite in the app, in-memory in tests.
- Little ceremony: a small codebase should stay small.

## Considered Options

- Transaction script
- Full clean architecture
- Hexagonal at the volatile edges only

## Decision Outcome

Chosen option: "Hexagonal at the volatile edges only", because it isolates exactly the parts that change or
need fakes, and nothing more.

- Ports: `QuizGenerator` (the LLM), `HouseRulesSource` (fetching Markdown: production fetches the URL, tests
  read `fixtures/`), and repositories for quizzes and attempts (SQLite in the app, in-memory in tests).
- Domain core is pure: scoring, weights, quiz validation, grounding check.
- One application service per use case, for example GenerateQuiz, StartAttempt, SubmitAnswers,
  GetMostMissed.
- The HTTP framework is not behind a port: thin route handlers call the use cases.
- No DTO-mapper-per-layer ceremony.

### Consequences

- Good, because the domain is tested with plain unit tests and no mocks.
- Good, because tests swap the LLM, house-rules source and storage through the ports.
- Good, because adding a provider or a database touches one adapter.
- Bad, because changing the HTTP framework would touch every route handler.

## Pros and Cons of the Options

### Transaction script

- Good, because it is the least code.
- Bad, because LLM calls, storage and scoring mix in the same functions, so tests need the real services.

### Full clean architecture

- Good, because every dependency points inward, including the web layer.
- Bad, because it adds DTOs, mappers and interfaces per layer that this app does not need.

### Hexagonal at the volatile edges only

- Good, because ports exist only where an adapter really changes or is faked.
- Neutral, because the web layer is coupled to its framework, by choice.
