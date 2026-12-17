# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Product

Before arrival, every guest of a building gets a short quiz generated from that building's house rules.
The goal is not to grade guests: it is to show the front desk which rules guests misunderstand
(parking, noise, check-in steps, deposits), so staff can explain them before problems happen.

The system is a backend agent in Node.js/TypeScript: it fetches a building's house rules, asks an LLM
to generate the quiz, runs it for a guest, scores the answers, stores everything and exposes a REST API.

## Domain glossary

Use these names in code, routes and tables. Do not invent synonyms.

- **Building**: a property with one house-rules source.
- **House rules**: a Markdown page fetched from a configurable URL. Never hardcode a building's content.
- **Quiz**: 5 to 8 ordered questions generated from one building's house rules. Immutable; regenerating creates
  a new quiz with the next version number. Every guest takes the building's latest quiz.
- **Question**: a prompt with exactly 4 options. Either single-answer (one correct option) or
  multiple-answer (two or more correct options). Each question cites the house-rules text it is based on.
- **Attempt**: one guest answering one quiz; it references that quiz.
- **Answer**: the options a guest selected for one question in one attempt.
- **Question score**: 0 to 4 points for one answer.
- **Weight**: the weight of a question in the final score.
- **Final score**: the weighted average of the question scores of an attempt.
- **Most-missed report**: per building, the questions guests get wrong most, for operations staff.

## Business rules (fixed, never improvise)

- A quiz has between 5 and 8 questions; every question has exactly 4 options.
- Single-answer question: 4 points if correct, 0 if wrong.
- Multiple-answer question: between 0 and 4 points, proportional to the correctly selected options.
  Formula: 4 * max(0, correct picks - wrong picks) / correct options (see `docs/business/0001-multiple-answer-scoring.md`).
- Weights form a geometric sequence starting at 1.0 and growing 10% per question: 1.0, 1.1, 1.21, ...
- Final score = sum(weight_i * score_i) / sum(weight_i).
- Questions are ordered by risk, costliest last, so they carry the biggest weights (see `docs/business/0002-order-questions-by-risk.md`).
- A guest passes with a combined result of 80% or more; passing is informative and never blocks a stay (see `docs/business/0003-passing-score-and-front-desk-view.md`).
- A retake is a new attempt with only the missed questions, at most 3 attempts per quiz version (see `docs/business/0004-retakes-repeat-only-missed-questions.md`).
- The most-missed report counts first attempts only (see `docs/business/0005-most-missed-report-from-first-attempts.md`).
- Staff can generate a new quiz version focused on past mistakes once 5 first attempts exist; only rules missed by at least 30% of them qualify (see `docs/business/0006-second-generation-strategy-past-mistakes.md`).
- Scoring is pure, deterministic and covered by unit tests.
- The app must run against any house-rules URL without code changes. Two sample buildings live in
  `fixtures/house-rules/`; both must always work.
- Quizzes are generated once per building and versioned, never per guest (see ADR 0008).
- All content is synthetic. Never add real guest data.

## LLM rules

- Never trust model output. Validate every generation against a schema; a malformed or partial
  generation must never crash the quiz or reach the database.
- Every question must be supported by the house rules: it carries a source quote, and code verifies
  the quote exists in the fetched Markdown. Unsupported questions are rejected, never shown to a guest.
- Every LLM call has a timeout and a fallback.
- Prompts live in their own files as named templates, not inline strings.
- Secrets are read from the environment. `.env.example` lists the variable names only; `.env` is
  never committed.
- Be explicit about what is a proof of concept: name it in the README instead of hiding it.

## Decisions

Decisions are recorded in MADR 4.0: architecture decisions (how the system is built) as ADRs in `docs/adr/`,
business decisions (how the product behaves for guests and staff) in `docs/business/`. A new choice of either
kind needs a new record; each folder's `CLAUDE.md` says how to write one.

@docs/adr/README.md
@docs/business/README.md

## Commands

Run `source ~/.nvm/nvm.sh && nvm use` first: the project pins Node 26 in `.nvmrc`.

- `npm run typecheck`: type-check `src/`, `test/` and the configs without emitting (`tsconfig.json`).
- `npm run build`: compile `src/` only to `dist/` (`tsconfig.build.json`).
- `npm start`: run the compiled `dist/index.js`, loading `.env` if it exists.
- `npm run watch`: compile `src/` with `tsc --watch` and restart `dist/index.js` on change, loading `.env` if it
  exists.
- `npm run lint`: Oxlint (type-aware); enforces the code rules below. `npm run lint:fix` applies safe fixes.
- `npm run format`: format with Prettier; `npm run format:check` only checks.
- `npm test`: run every Vitest project once (unit, integration, e2e).
- `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`: run one level of the pyramid.
- `npm run test:watch`: Vitest in watch mode.
- `npm run test:coverage`: run once with v8 coverage of `src/` (report in `coverage/`).
- One test file: `npx vitest run test/unit/scoring.test.ts` (add `:<line>` to run the test on that line).
- `npm run check`: typecheck, lint, format check and tests in one go; run it before every commit.

## TypeScript and modules

- TypeScript 7 (native compiler), ESM (`"type": "module"`, `nodenext`).
- `tsc` emits `dist/` and Node 26 runs it; `npm run watch` recompiles with `tsc --watch` and restarts
  `dist/index.js` with `node --watch`.
- Relative imports only, written with the `.ts` extension (`import { x } from "./scoring.ts"`);
  `tsc` rewrites them to `.js`. No path aliases.
- Only erasable syntax except parameter properties: no `enum`, no `namespace`.
  Use `as const` objects and union types instead of enums.
- Type-only imports use `import type` (`verbatimModuleSyntax`).
- TS 7 does not load `@types/*` automatically: add new global type packages to `types` in `tsconfig.json`.

## Code rules

- No comments. The code must explain itself through names.
- No magic numbers or strings. Name them as UPPER_SNAKE_CASE constants, or static constants on the class
  they belong to. Short error messages may stay inline; prompts and other long texts live in their own files.
- No for / while loops. Use array methods (map, filter, reduce, forEach, some, every, find, flatMap,
  Promise.all).
- Extract logic into declarative functions or methods named with an imperative verb. The callback of a loop
  method that does more than one trivial expression gets its own name.
- A helper used only by a class is a private method of that class, never a non-exported function in the same
  file. Order class members top-down (Clean Code's stepdown rule): constructor, public methods, then each
  private method right below the method that first calls it.
- A static factory that builds a domain object is named `create`.
- Declare constructor-assigned properties as parameter properties (an access modifier and `readonly` on the constructor parameter) instead of declaring a field and assigning it in the body. This applies to every class.
- At most 300 lines per file, one responsibility per file.
- Variables, functions, methods and constants have at most 30 characters. Class, component and file names may
  be longer.
- `src/application/ports/` holds interfaces only; concrete application error classes live in
  `src/application/errors/`, and domain errors live in `src/domain/errors/`.
- A use case is a class in `src/application/use-cases/` with exactly one public method, `execute(input)`. Its input and output DTO types live in the same file (the output is plain data, never a domain object), and the input's Zod schema lives in `src/application/schemas/`, typed against the input DTO. Ports come in through the constructor.
- Generated files (route trees, type definitions, lockfiles) are exempt. Never edit them by hand; regenerate
  them with their tool, and gitignore them when the tool can rebuild them.

## Workflow

- TDD: write the failing test first, then the code that makes it pass. Scoring and generation
  validation never get code without a test first.
- Tests live in `test/<level>/`, mirroring `src/`, named `*.test.ts`:
    - `unit`: pure domain logic, no I/O.
    - `integration`: one adapter against its real dependency (DB, fixture files, AI SDK with a mocked model).
    - `e2e`: the REST API end to end, wired with fake adapters.
- Tests never call real LLM APIs: they swap in fake adapters through the ports.
- The pre-commit hook (Husky) runs lint-staged (Oxlint fix + Prettier on staged files), typecheck, tests
  and build, stopping at the first failure. Never bypass it with `--no-verify`; fix what it reports.
- Commits: Conventional Commits, at most 50 characters, one line, no body, no AI signature or
  Co-Authored-By.
- `fixtures/house-rules/` holds the sample house rules verbatim: never edit them.
