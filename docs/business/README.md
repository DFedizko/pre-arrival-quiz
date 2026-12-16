# Business decisions

Business decisions are recorded in the [MADR 4.0](https://adr.github.io/madr/) format: how the product behaves
for guests and front-desk staff. Architecture decisions live in [`docs/adr/`](../adr/README.md).

- [0001 Multiple-answer scoring](0001-multiple-answer-scoring.md): correct minus wrong picks, floored at 0,
  scaled to 4 points; the same formula scores single-answer questions.
