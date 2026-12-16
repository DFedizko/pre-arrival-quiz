---
status: accepted
date: 2026-12-16
---

# Most-missed report from first attempts

## Context and Problem Statement

Operations wants to know which questions guests get wrong most, per building. What does the report count, what
does it show, and what does the front desk do with it?

## Decision Drivers

- Retakes repeat only missed questions, so counting them would inflate the hardest questions.
- Item analysis in assessment measures each question's difficulty (share answered right) and which wrong option
  people pick; a wrong option picked more than the right one points to a shared misconception or a flawed
  question.
- Hosts send a reminder of the key rules 24 to 48 hours before check-in.

## Considered Options

- Count all attempts
- Count first attempts only

## Decision Outcome

Chosen option: "Count first attempts only", because the first attempt shows what guests understood from the
house rules alone.

For each building and quiz version, the report lists every question with: the share of first attempts that
missed it (fewer than 4 points), the wrong option picked most and how often, and the house-rules quote. Most
missed first.

The front desk uses it to:

- put the top missed rules in the pre-arrival reminder and explain them at check-in;
- review a rule's wording, or ask for a new quiz version, when a wrong option is picked more than the right one.

### Consequences

- Good, because each line points to a concrete action: remind, explain, or fix the rule or the question.
- Good, because retakes do not distort the numbers.
- Bad, because a quiz version with few guests gives unreliable percentages.
- Bad, because the report is per quiz version, so a new version starts its counts over.

## Pros and Cons of the Options

### Count all attempts

- Good, because it uses every answer.
- Bad, because retakes repeat only missed questions, so those questions are counted more than once.
