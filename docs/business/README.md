# Business decisions

Business decisions are recorded in the [MADR 4.0](https://adr.github.io/madr/) format: how the product behaves
for guests and front-desk staff. Architecture decisions live in [`docs/adr/`](../adr/README.md).

- [0001 Multiple-answer scoring](0001-multiple-answer-scoring.md): correct minus wrong picks, floored at 0,
  scaled to 4 points; the same formula scores single-answer questions.
- [0002 Order questions by risk](0002-order-questions-by-risk.md): questions are sorted low to high risk, so the
  costliest rules carry the biggest weights.
- [0003 Passing score and front-desk view](0003-passing-score-and-front-desk-view.md): 80% on the combined result, informative only; staff see missed questions with their house-rules quotes.
- [0004 Retakes repeat only missed questions](0004-retakes-repeat-only-missed-questions.md): a retake is a new attempt with only the missed questions, at most 3 attempts.
- [0005 Most-missed report from first attempts](0005-most-missed-report-from-first-attempts.md): per question, share missed and the most-picked wrong option, from first attempts only.
- [0006 Second generation strategy: past mistakes](0006-second-generation-strategy-past-mistakes.md): staff can ask for a new version reinforcing the rules missed by at least 30% of 5 or more first attempts.
