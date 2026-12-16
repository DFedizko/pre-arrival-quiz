# Architecture decisions

Architecture decisions are recorded as ADRs in the [MADR 4.0](https://adr.github.io/madr/) format.

- [0001 Use the Vercel AI SDK for LLM calls](0001-use-the-vercel-ai-sdk-for-llm-calls.md): one structured
  generation with a Zod schema, a timeout and a one-line provider switch.
- [0002 Hexagonal architecture at the volatile edges only](0002-hexagonal-architecture-at-the-volatile-edges-only.md):
  ports for the LLM, house rules and storage; pure domain; thin HTTP handlers.
- [0003 LLM providers and fallback chain](0003-llm-providers-and-fallback-chain.md): Groq gpt-oss-120b, then
  Groq Qwen, then OpenRouter GLM, then the last approved quiz.
- [0004 Validate and ground every generated question](0004-validate-and-ground-every-generated-question.md):
  Zod schema, source quote found in the house rules, and a judge model.
- [0005 Vitest as the test runner](0005-vitest-as-the-test-runner.md): runs on Node 26 and handles TypeScript
  7, with built-in mocking and projects.
- [0006 TDD with a full test pyramid and mocked adapters](0006-tdd-with-a-full-test-pyramid-and-mocked-adapters.md):
  tests first, unit to end-to-end, never a real LLM call.
- [0007 Git hooks with Husky](0007-git-hooks-with-husky.md): pre-commit runs lint, format, typecheck, tests and
  build; no `--no-verify`.
- [0008 Quiz versions per building](0008-quiz-versions-per-building.md): one immutable quiz version per
  building for every guest; regenerate once, then the last approved version, then HTTP 503.
- [0009 Multiple-answer scoring formula](0009-multiple-answer-scoring-formula.md): correct minus wrong picks,
  floored at 0, scaled to 4 points; the same formula scores single-answer questions.

## Adding an ADR

Copy the [MADR 4.0 template](https://github.com/adr/madr/blob/4.0.0/template/adr-template.md) to
`NNNN-title-with-dashes.md` with the next number, with status `proposed` until it is accepted. An accepted ADR
is never edited: to change it, write a new ADR and mark the old one `superseded by ADR-NNNN`.
