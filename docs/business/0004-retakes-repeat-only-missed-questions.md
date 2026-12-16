---
status: accepted
date: 2026-12-16
---

# Retakes repeat only missed questions

## Context and Problem Statement

A guest who scores below 80% may want to try again. Can they retake the quiz, which questions do they see, and
what happens to their first answers?

## Decision Drivers

- Answers and scores already given must never change.
- Asking again what the guest already got right wastes their time.
- Learning platforms let people retake the whole test or only the missed questions, and often cap retakes.
- In mastery learning, the first attempt shows unaided understanding; a retake shows what was learned after.

## Considered Options

- No retakes
- Retake the whole quiz
- Retake only the missed questions, up to 3 attempts

## Decision Outcome

Chosen option: "Retake only the missed questions, up to 3 attempts", because it respects the guest's time and
keeps every earlier answer intact.

A retake is a new attempt on the same quiz version, containing only the questions the guest did not answer fully
right (fewer than 4 points). A guest has at most 3 attempts per quiz version. Earlier attempts are never changed.
The guest's combined result (see 0003) decides "passed"; the most-missed report counts first attempts only
(see 0005).

### Consequences

- Good, because a correctly answered question is never asked again.
- Good, because the full history of attempts stays as it was given.
- Bad, because a retake shows the same questions and options, so a guest can pass by elimination rather than
  understanding.
- Bad, because a new quiz version starts a guest's attempts over.

## Pros and Cons of the Options

### No retakes

- Good, because it is simplest.
- Bad, because a guest who misread one question cannot correct it before arrival.

### Retake the whole quiz

- Good, because the retake scores on the same scale as the first attempt.
- Bad, because it asks again what the guest already knows.
