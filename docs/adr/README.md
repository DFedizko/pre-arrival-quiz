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
- [0009 SQLite without an ORM or migrations](0009-sqlite-without-orm-or-migrations.md): Node's built-in
  `node:sqlite`, plain SQL in a `schema.sql` applied at startup; delete `data/quiz.db` on a schema change.
- [0010 Fastify with Zod, routes as inbound adapters](0010-fastify-with-zod-routes-as-adapters.md): Fastify 5
  with `fastify-type-provider-zod`; thin routes in `src/adapters/http/routes/` validate with the application's
  Zod schemas and call the use cases' `execute`.
- [0011 Trace LLM calls in Langfuse through OpenTelemetry](0011-trace-llm-calls-in-langfuse-through-opentelemetry.md):
  AI SDK telemetry with the Langfuse integration and span processor; off without keys.
