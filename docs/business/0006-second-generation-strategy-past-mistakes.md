---
status: accepted
date: 2026-12-17
---

# Second generation strategy: past mistakes

## Context and Problem Statement

A building's quiz is generated once from its house rules and reused for every guest (ADR 0008). The most-missed
report then shows which rules guests get wrong (0005). Nothing feeds that back into the quiz. How else can a quiz be
generated, and when?

## Decision Drivers

- The quiz exists to show the front desk which rules guests misunderstand, and to help guests learn them.
- Changing the quiz changes what guests see and restarts the report's counts, so it must not happen by accident.
- One guest's isolated mistake must not reshape the quiz for everyone.
- Every generated question still goes through the quote check and the judge (ADR 0004).

## Considered Options

- By section: one question per house-rules section
- By past mistakes: a new version that reinforces the rules guests missed most
- By risk only: keep one strategy and order its questions by risk (0002)

## Decision Outcome

Chosen option: "By past mistakes", because it closes the loop the product exists for: guests miss a rule, the front
desk sees it, and the next quiz asks about it again in new words.

Staff ask for it from the admin page; it is never automatic. It needs at least 5 submitted first attempts on the
current version, and only rules missed by at least 30% of them qualify (with 5 guests: at least 2 missed the same
rule). The up to 5 most-missed qualifying rules are passed to the model, which writes a new 5 to 8 question quiz that
asks about them again, completed with other rules if needed. The result is always a new version, even when the house
rules did not change, and it reports how many of those rules the new questions cover, checked in code by their quotes.

Without enough data nothing is generated: fewer than 5 first attempts shows how many guests are still needed; no rule
reaching 30% means the current quiz is working. If generation fails, staff get an error instead of the old version.

### Consequences

- Good, because the quiz improves from real guest answers, and staff see which missed rules it covers.
- Good, because the thresholds keep one guest's slip from changing everyone's quiz.
- Good, because it costs two LLM calls only when staff ask.
- Bad, because a new version restarts the most-missed counts and guests' attempts.
- Bad, because 5 guests and 30% are judgement calls, not measured; they are named constants.
- Bad, because coverage only checks that a rule is asked again, not that the new wording is clearer.

## Pros and Cons of the Options

### By section

- Good, because every section of the house rules gets a question.
- Bad, because coverage of the page says nothing about what guests actually misunderstand.

### By risk only

- Good, because it adds nothing.
- Bad, because ordering is not a second strategy, and the quiz never learns from guest answers.
