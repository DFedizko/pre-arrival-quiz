# pre-arrival-quiz

Before arrival, every guest of a building gets a short quiz generated from that building's house rules. The point is
not to grade guests: it tells the front desk which rules guests misunderstand (parking, noise, check-in, deposits),
so staff can explain them before they become a fee, a tow or an early check-out.

A Node.js / TypeScript agent system: it fetches a building's house rules (Markdown at a URL), asks an LLM for 5 to 8
questions, checks every question against the rules with code and a second model, runs the quiz for guests, scores it,
stores everything in SQLite, exposes a REST API and a small web UI, and traces every LLM call in Langfuse.

Every architecture choice (AI SDK, providers and fallback, judge model, hexagonal ports, SQLite, Fastify, tests) is an
ADR in [`docs/adr/`](docs/adr/README.md) with its reasons and trade-offs; product rules (scoring, question order,
passing, retakes, the most-missed report, generation strategies) are recorded in [`docs/business/`](docs/business/README.md).

## HOW TO RUN

Requirements: **Node.js 26** (`.nvmrc`; with nvm: `nvm install && nvm use`), a free
[Groq](https://console.groq.com/keys) API key and a free [OpenRouter](https://openrouter.ai/settings/keys) API key.
Nothing else is installed globally: SQLite is Node's built-in `node:sqlite`.

```sh
npm ci
cp .env.example .env        # fill GROQ_API_KEY and OPENROUTER_API_KEY
npm run build
npm start                   # API and UI on http://localhost:3000
npm run check               # typecheck, lint, format and all tests (no real LLM calls)
```

| Variable                                                          | Required | What it is                                       |
| ----------------------------------------------------------------- | -------- | ------------------------------------------------ |
| `GROQ_API_KEY`, `OPENROUTER_API_KEY`                              | yes      | LLM keys: Groq models first, OpenRouter fallback |
| `PORT`, `DATABASE_PATH`                                           | no       | default `3000` and `data/quiz.db`                |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` | no       | trace every LLM call in Langfuse; off without    |

Pages: http://localhost:3000 for guests, http://localhost:3000/desk for the front desk (guest lookup, most-missed
report) and http://localhost:3000/admin for staff (generate a building's quiz, or a new version focused on past
mistakes). The first quiz of a building takes about 4 to 5 seconds; every later guest reuses it.

Buildings and their house-rules URLs are in [`config/buildings.json`](config/buildings.json): adding one is a line,
no code change. Both samples are raw files on a public Gist, with byte-identical copies in
[`fixtures/house-rules/`](fixtures/house-rules/).

| Route                                            | Does                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| `GET /buildings`                                 | the configured buildings                                           |
| `POST /buildings/:buildingId/quiz`               | the building's current quiz, generated once per house-rules change |
| `POST /buildings/:buildingId/quiz/past-mistakes` | new version focused on the rules guests missed most (staff)        |
| `POST /buildings/:buildingId/attempts`           | start an attempt `{ guestReference }`                              |
| `GET /attempts/:attemptId`                       | reload: questions before submit, stored result after               |
| `POST /attempts/:attemptId/submit`               | `{ answers: [{ questionId, optionIds }] }`                         |
| `POST /attempts/:attemptId/retake`               | new attempt with only the missed questions                         |
| `GET /buildings/:buildingId/most-missed`         | most-missed report for the latest version                          |

Errors: `400` invalid input, `404` unknown building or attempt, `409` the state forbids it, `422` answers that don't fit
the attempt, `503` no quiz available and generation failed.

With the Langfuse variables set, each generation shows up in **Tracing** as `generate-quiz` (or
`generate-quiz-past-mistakes`) and `judge-questions`, with model, prompt, output, tokens, latency and fallback hop
([ADR 0011](docs/adr/0011-trace-llm-calls-in-langfuse-through-opentelemetry.md)).

## ASSUMPTIONS

- A quiz belongs to a building, not a guest: every guest of a building takes its latest quiz version, so results are
  comparable and the LLM runs once per house-rules change, not per guest.
- Guests are identified by an opaque `guestReference` from the booking system; no names or personal data are stored.
- All guest data is synthetic.
- "Passed" is informative: platforms ask guests to acknowledge house rules but don't block stays on a test.
- Staff and the front desk use the web UI or the JSON API; there are no user accounts.
- Free model tiers are enough for a proof of concept (Groq: 10 requests/min, 100/day per model).

## NOT BUILT

The core is built to production standards: validated LLM output, fallbacks, immutable records, tests at every
level and a pre-commit hook. These parts are proof-of-concept level, or not built:

- **No authentication or authorization**: anyone who can reach the API can read reports and start attempts.
- **SQLite with no migrations** ([ADR 0009](docs/adr/0009-sqlite-without-orm-or-migrations.md)): a schema change
  means deleting `data/quiz.db`; production would use Postgres with versioned migrations behind the same ports.
- **Prompt injection**: house rules are wrapped in tags and the prompt treats them as data, but a malicious page could
  still steer the model. The quote check and the judge limit what reaches guests; tags inside the page are not escaped.
- **No per-section generation strategy**: two strategies exist (full house rules, past mistakes).
- **No load testing**; one process, one SQLite writer.
- Unsent answers are kept only on the guest's device and browser, not across devices.
- **The judge and the risk tags are model judgements**: proven on a few live runs, not measured with an eval set.
- The most-missed report shows percentages from the first guest on; only the past-mistakes strategy waits for 5.
- A new quiz version restarts guests' attempts and the report's counts.

## AI LOG

Built with Claude Code (Claude Opus) as a pair: I discussed and decided each design first, then AI agents wrote the
code test-first in small branches, each reviewed by me before merging. Every decision is recorded in `docs/`.

Where AI helped: scaffolding (TypeScript 7, Oxlint, Vitest, Husky), market research on scoring and passing rules
(Canvas, Moodle, Blackboard; compliance training's 80% standard; item analysis for the most-missed report), checking
library versions and docs, writing tests first, live smoke runs.

Where I corrected it or rejected its output:

- typescript-eslint doesn't support TypeScript 7 yet: switched to Oxlint.
- Rejected over-engineering again and again: an `HttpClient` port over `fetch`, a generic validator class (became a
  shape-only Zod schema plus rules in `Quiz.create`), a reducer-based model chain (became simple recursion), a
  regex helper for prompt tags, a token-cap helper, a use case with six methods and nested try/catch (now four).
- Moved scoring out of the ADRs: it's a business decision, so business decisions got their own folder.
- The first judge model call failed live (Groq refused Qwen's token request): capped Qwen at 900 tokens with thinking off.
- The AI proposed 75% as the pass mark; the market research it then did pointed to 80%.
- A live check showed the model put the right answer first in every question (always picking A scored 100%):
  options are now shuffled deterministically in the domain.
- The AI first proposed taking "passed" from the retake alone, which would show 100% after answering two questions:
  replaced with the combined result over the whole quiz.
- UI built with a design skill applied to avoid templated "AI-looking" pages; the font is self-hosted.
- Langfuse integration built from Langfuse's official docs MCP server and agent skill.
- Set code rules for the agents (no comments, no magic values, no loops, use cases with one `execute`, parameter
  properties) and checked every change against them.

## TIME SPENT

About 6 hours:

- **About 2 hours: understanding and context.** Understanding the business, choosing the architecture and the tools,
  and writing the context the coding agents work from: `CLAUDE.md` with the code rules, the test skill, and the ADRs
  and business records.
- **About 3 hours: building.** The required core first (generation, validation, scoring, storage, API, most-missed
  report), then the nice-to-haves: the web UI, Langfuse, retakes that skip questions already answered right and the past-mistakes
  strategy.
- **About 1 hour: validation.** Checking every requirement of the brief against the app, live runs, and a last
  nice-to-have.

## DECISIONS

1. **Unsupported questions:** every question quotes the house rules; code drops it if the quote isn't in the page, and
   a second model drops what the quote doesn't support. Under 5 left: regenerate once, then the last approved quiz,
   then HTTP 503 ([ADR 0004](docs/adr/0004-validate-and-ground-every-generated-question.md), [ADR 0008](docs/adr/0008-quiz-versions-per-building.md)).
2. **Passed:** 80% or more on the guest's combined result over the whole quiz; informative only, never blocks a stay.
   The front desk sees, per guest, passed or not and each missed rule with its quote ([0003](docs/business/0003-passing-score-and-front-desk-view.md)).
3. **Retakes:** a new attempt with only the missed questions, at most 3 per quiz version; earlier attempts never change ([0004](docs/business/0004-retakes-repeat-only-missed-questions.md)).
4. **Immutable once answered:** the quiz version (questions, shuffled options, correct answers, weights) and the
   submitted attempt (selections, points, scores); new house rules create a new version.
5. **Most-missed list:** first attempts only, per question the share missed and the wrong option picked most; the front
   desk puts the top rules in the reminder sent before check-in and rewords a rule when a wrong option beats the right
   one ([0005](docs/business/0005-most-missed-report-from-first-attempts.md)).

**Data model.** One quiz per building and version, never per guest, so guests' results are comparable. An attempt is
one guest answering one quiz version. Tables: `quizzes`, `questions` (with stored weights), `question_options`,
`attempts`, `answers` (points), `answer_selections` (options picked). Nothing is updated after submit; a reload reads
the stored rows, and unsent answers are kept on the guest's device. Scoring: `4 × max(0, right − wrong picks) / right
options`, weights 1.0 growing 10% per question, questions ordered by risk ([0001](docs/business/0001-multiple-answer-scoring.md), [0002](docs/business/0002-order-questions-by-risk.md)).

**Two generation strategies:** the full house rules (default), and past mistakes on a staff request once 5 guests
answered and a rule was missed by at least 30% of them ([0006](docs/business/0006-second-generation-strategy-past-mistakes.md)).

## SCREENSHOTS

Guest answering the quiz:

![Guest answering the quiz](docs/screenshots/guest-quiz.png)

Guest result, with each missed rule and its house-rules quote:

![Guest result](docs/screenshots/guest-result.png)

Front desk: rules guests get wrong, and a guest lookup:

![Front desk](docs/screenshots/desk.png)

Quiz admin, including the new version focused on past mistakes:

![Quiz admin](docs/screenshots/admin-past-mistakes.png)
