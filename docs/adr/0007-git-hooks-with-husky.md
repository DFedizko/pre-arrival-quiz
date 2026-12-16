---
status: accepted
date: 2026-12-16
---

# Git hooks with Husky

## Context and Problem Statement

CLAUDE.md asks for `npm run check` before every commit, and the project is written test-first. Several agents
commit in parallel. How do we make sure no commit breaks lint, formatting, types, tests or the build?

## Decision Drivers

- Every commit must pass lint, format, typecheck, tests and build.
- The check must run by itself, not depend on someone remembering it.
- The hooks must be versioned with the repository and installed with the dependencies.

## Considered Options

- Husky with lint-staged
- Relying on contributors to run the checks by hand
- Checks in CI only

## Decision Outcome

Chosen option: "Husky with lint-staged". The pre-commit hook runs:

1. Oxlint and Prettier on the staged files (lint-staged).
2. Typecheck.
3. All tests.
4. Build.

Bypassing the hooks (`--no-verify`) is not allowed.

### Consequences

- Good, because a broken commit never enters the history.
- Good, because lint-staged keeps linting and formatting limited to the files being committed.
- Bad, because commits get slower as the test suite grows.

## Pros and Cons of the Options

### Husky with lint-staged

- Good, because the hooks live in the repository and install with `npm install`.
- Good, because problems are caught before they are committed.
- Bad, because every commit pays the cost of the full test run.

### Relying on contributors to run the checks by hand

- Good, because it costs nothing.
- Bad, because a forgotten check lets a broken commit in.

### Checks in CI only

- Good, because commits stay fast.
- Bad, because problems are found only after the push, and broken commits stay in the history.
