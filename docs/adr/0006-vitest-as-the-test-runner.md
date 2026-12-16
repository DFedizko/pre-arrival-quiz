---
status: accepted
date: 2026-12-16
---

# Vitest as the test runner

## Context and Problem Statement

The project is written test-first (ADR-0007) in TypeScript 7 on Node 26. It needs unit, integration and
end-to-end tests, and mocks for adapters. Which test runner do we use?

## Decision Drivers

- Tests run on Node 26, the runtime production uses.
- Works with TypeScript 7 without depending on `tsc` internals.
- Built-in mocking.
- Separate projects for unit, integration and end-to-end tests.

## Considered Options

- `bun test`
- Vitest
- `node:test`

## Decision Outcome

Chosen option: "Vitest" (version 5), because it supports Node 26, transforms TypeScript itself (so it does not
depend on `tsc` and TypeScript 7 is fine), and has built-in mocking and projects for unit, integration and
end-to-end tests.

### Consequences

- Good, because tests run on the same runtime as production.
- Good, because one runner covers all three test levels with its projects.
- Bad, because it adds a development dependency.

## Pros and Cons of the Options

### `bun test`

- Good, because it is fast.
- Bad, because it runs tests inside the Bun runtime, not Node 26, which is what production runs.
- Bad, because Bun is not installed in the project's environment.
- Bad, because its Jest compatibility is partial.

### Vitest

- Good, because it supports Node 26 and transforms TypeScript itself.
- Good, because mocking and projects are built in.
- Neutral, because it is one more dependency to keep up to date.

### `node:test`

- Good, because it ships with Node and needs no dependency.
- Bad, because its mocking and project grouping are more limited, so we would build that support ourselves.
