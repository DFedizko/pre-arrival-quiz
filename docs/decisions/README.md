# Architecture decisions

Architecture decisions are recorded as ADRs in the [MADR 4.0](https://adr.github.io/madr/) format.

- [0001 Record architecture decisions with MADR](0001-record-architecture-decisions-with-madr.md): ADRs live
  here in MADR 4.0 format and are never edited once accepted, only superseded.
- [0002 Use the Vercel AI SDK for LLM calls](0002-use-the-vercel-ai-sdk-for-llm-calls.md): one structured
  generation with a Zod schema, a timeout and a one-line provider switch.
- [0003 Hexagonal architecture at the volatile edges only](0003-hexagonal-architecture-at-the-volatile-edges-only.md):
  ports for the LLM, house rules and storage; pure domain; thin HTTP handlers.
- [0004 LLM providers and fallback chain](0004-llm-providers-and-fallback-chain.md): Groq gpt-oss-120b, then
  Groq Qwen, then OpenRouter GLM, then the last approved quiz.
- [0005 Validate and ground every generated question](0005-validate-and-ground-every-generated-question.md):
  Zod schema, source quote found in the house rules, and a judge model.
- [0006 Vitest as the test runner](0006-vitest-as-the-test-runner.md): runs on Node 26 and handles TypeScript
  7, with built-in mocking and projects.
- [0007 TDD with a full test pyramid and mocked adapters](0007-tdd-with-a-full-test-pyramid-and-mocked-adapters.md):
  tests first, unit to end-to-end, never a real LLM call.
- [0008 Git hooks with Husky](0008-git-hooks-with-husky.md): pre-commit runs lint, format, typecheck, tests and
  build; no `--no-verify`.

## Adding an ADR

Copy the [MADR template](https://github.com/adr/madr/blob/4.0.0/template/adr-template.md) to the next number,
with status `proposed` until it is accepted. To change an accepted decision, write a new ADR that supersedes it
instead of editing the old one.
