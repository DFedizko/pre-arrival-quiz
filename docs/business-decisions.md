# Business decisions

This file records the business and product rules of the quiz: how guests are scored and what the front desk
sees. Each decision has its own section with what was decided, why, the alternatives and the date.
Architecture choices live in [`docs/adr/`](adr/README.md).

## Multiple-answer scoring

### Decision

A question scores `4 * max(0, correctPicks - wrongPicks) / correctOptionCount` points. Each wrong pick
cancels one right pick, and the score never goes below 0. Selections count once each, and an empty selection
scores 0. With correct options A and B: {A, B} = 4, {A} = 2, {A, C} = 0, {A, B, C, D} = 0.

The same formula covers single-answer questions: the right pick alone gives 4, and any wrong pick gives 0.

### Why

- The requirement says a multiple-answer question scores "between 0 and 4 points, proportional to the
  correctly selected options".
- Without a penalty, a guest can tick all 4 options and get full points, which hides the misunderstandings
  the front desk needs to see.
- Market practice:
    - Canvas New Quizzes offers "partial credit with penalty" or an exact match, and no partial credit
      without a penalty.
    - Moodle gives wrong options negative percentages and floors a multiple-answer total at 0; its docs warn
      that without a penalty "students can simply tick all choices and get the full grade".
    - Blackboard's "partial and negative credit" subtracts points for wrong picks, and only goes below 0 if
      that is enabled.
    - Google Forms grades checkbox questions all-or-nothing.

### Alternatives considered

- Count correct picks only (`4 * correctPicks / correctOptionCount`): rejected, because ticking every option
  gives full points.
- All-or-nothing: rejected, because the score is only ever 0 or 4, which is not proportional, and a nearly
  right answer looks the same as a wrong one.

### Date

2026-12-16
