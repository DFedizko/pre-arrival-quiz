---
status: accepted
date: 2026-12-16
---

# Record architecture decisions with MADR

## Context and Problem Statement

The project makes choices that shape all later work: which LLM library to use, how the code is layered, how
generated questions are checked, how tests run. Agents and people join the work without the history of these
choices. Where do we write them down, and in what form, so the reasons survive?

## Decision Drivers

- Every contributor, human or agent, must find the reasons behind a choice before changing it.
- The record lives next to the code and is reviewed in the same pull requests.
- A decision must not be rewritten silently after the fact.
- The format should be known and need no tooling.

## Considered Options

- MADR 4.0 files in `docs/decisions/`
- Free-form notes in the README or CLAUDE.md
- No written record (decisions live in pull requests and chat)

## Decision Outcome

Chosen option: "MADR 4.0 files in `docs/decisions/`", because it is a widely used plain Markdown format with
fixed sections for context, options and consequences, and it lives in the repository.

- Files are named `NNNN-title-with-dashes.md`, numbered from 0001.
- An accepted ADR is never edited, except to set its status to `superseded by ADR-NNNN` when a newer ADR
  replaces it.
- `docs/decisions/README.md` indexes every ADR, and CLAUDE.md imports that index.

### Consequences

- Good, because the reason behind each choice is one file away from the code it governs.
- Good, because history stays honest: a changed mind is a new ADR, not an edited old one.
- Bad, because writing an ADR adds a small cost to every architectural change.

### Confirmation

Pull request review checks that a new architectural choice comes with a new ADR and that accepted ADRs are
not edited beyond their status.

## Pros and Cons of the Options

### MADR 4.0 files in `docs/decisions/`

- Good, because the template asks for options and consequences, not only the outcome.
- Good, because it is plain Markdown, versioned and reviewed with the code.
- Neutral, because the full template is longer than a one-line note.

### Free-form notes in the README or CLAUDE.md

- Good, because there is nothing new to learn.
- Bad, because notes grow without structure and rejected options get lost.
- Bad, because CLAUDE.md must stay short and focused on rules.

### No written record

- Good, because it costs nothing now.
- Bad, because the reasons are lost, and the same debates come back.

## More Information

MADR: https://adr.github.io/madr/
