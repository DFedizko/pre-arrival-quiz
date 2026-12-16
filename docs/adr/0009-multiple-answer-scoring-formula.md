---
status: accepted
date: 2026-12-16
---

# Multiple-answer scoring formula

## Context and Problem Statement

A multiple-answer question has two or more correct options among its 4, and the business rules only say it
scores "between 0 and 4 points, proportional to the correctly selected options". They left open whether a
wrong selection costs points. Which formula turns a guest's selected options into a question score?

## Decision Drivers

- The requirement: between 0 and 4 points, proportional to the correctly selected answers.
- A guest who ticks every option must not get full points: the score has to show which rules the guest
  misunderstands, which is the point of the product.
- One formula for single-answer and multiple-answer questions keeps scoring simple, pure and easy to test.
- Market practice in quiz tools:
    - Canvas New Quizzes offers "partial credit with penalty" or an exact match for multiple-answer
      questions, and no partial credit without a penalty.
    - Moodle gives wrong options negative percentages and floors a multiple-answer total at 0; its docs warn
      that without a penalty "students can simply tick all choices and get the full grade".
    - Blackboard's "partial and negative credit" subtracts points for wrong picks, and only goes below 0 if
      that is enabled.
    - Google Forms grades checkbox questions all-or-nothing.

## Considered Options

- Count correct picks only
- Correct minus wrong picks, floored at 0
- All-or-nothing

## Decision Outcome

Chosen option: "Correct minus wrong picks, floored at 0", because it is proportional to the correctly
selected options, cannot be gamed by ticking every option, never goes below 0, and matches what Moodle,
Canvas and Blackboard do.

`points = 4 * max(0, correctPicks - wrongPicks) / correctOptionCount`

Selections are a set: a repeated option counts once, and an empty selection scores 0. A selected id that is
not one of the question's options is rejected as an error.

With correct options A and B: {A, B} = 4, {A} = 2, {A, C} = 0, {A, B, C, D} = 0.

The same formula covers single-answer questions: with one correct option, the right pick alone gives 4 and
any wrong pick gives 0, as the business rules require.

### Consequences

- Good, because a guest who ticks everything gets 0, so the most-missed report shows a real misunderstanding.
- Good, because one pure function scores both kinds of question.
- Good, because a partly right answer still earns partial points.
- Bad, because one wrong pick cancels one right pick, which a guest may find strict.

## Pros and Cons of the Options

### Count correct picks only

`points = 4 * correctPicks / correctOptionCount`

- Good, because it is the most literal reading of "proportional to the correctly selected options".
- Bad, because a guest can tick all 4 options and get full points.
- Bad, because no major quiz tool offers it: Moodle's docs warn against exactly this.

### Correct minus wrong picks, floored at 0

- Good, because it gives partial points and still penalises guessing.
- Good, because it matches Moodle, Canvas's "partial credit with penalty" and Blackboard's partial and
  negative credit.
- Neutral, because the floor at 0 drops the extra penalty once wrong picks outnumber right ones.

### All-or-nothing

- Good, because it is the simplest rule, as in Google Forms and Canvas's exact match.
- Bad, because the score is only ever 0 or 4, which breaks "between 0 and 4, proportional".
- Bad, because a nearly right answer looks the same as a fully wrong one in the most-missed report.
