---
status: accepted
date: 2026-12-16
---

# Passing score and front-desk view

## Context and Problem Statement

Each guest gets a weighted final score between 0% and 100%. The front desk needs a simple signal from it before
the guest arrives. What does "passed" mean, and who sees it in what form?

## Decision Drivers

- The quiz exists to tell the front desk which rules a guest misunderstands, not to grade the guest.
- Rental platforms only ask guests to acknowledge house rules; none blocks a stay on a scored test, and some
  rules are not enforceable everywhere.
- Compliance training most often passes at 80%; stricter programs demand 100%, which frustrates people and
  forces many retakes.
- A guest who retakes only the missed questions must not look perfect after answering two of them.

## Considered Options

- 80%, informative only
- 100%, informative only
- 80% as a gate that blocks check-in

## Decision Outcome

Chosen option: "80%, informative only", because it is the common market standard and the quiz should start a
conversation at the desk, not stop a guest at the door.

A guest has passed when their combined result is 80% or more. The combined result covers the whole quiz: each
question counts with the guest's latest answer to it (the first attempt's if it was right, the retake's
otherwise), weighted with the quiz's weights. Each attempt also keeps its own score.

Front-desk staff see, for each arriving guest: passed or not, the combined percentage, and every question still
missed with the house-rules quote it comes from, so they can explain exactly those rules at check-in.

### Consequences

- Good, because staff get a short list of rules to explain per guest instead of a bare number.
- Good, because a guest is never refused because of a quiz.
- Bad, because a guest can ignore the quiz without consequence; the result only helps staff prepare.
- Bad, because 80% still lets a guest miss a costly rule; risk ordering gives those rules the biggest weights,
  but the missed list is what staff must read.

## Pros and Cons of the Options

### 100%, informative only

- Good, because every misunderstanding shows up as "not passed".
- Bad, because most guests would not pass, so the signal stops meaning anything.

### 80% as a gate

- Good, because guests would take the quiz seriously.
- Bad, because blocking a paid stay over a quiz goes beyond market practice and may not be enforceable.
