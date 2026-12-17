# pre-arrival-quiz

Before arrival, every guest of a building gets a short quiz generated from that building's house rules. The point is
not to grade guests: it tells the front desk which rules guests misunderstand (parking, noise, check-in, deposits),
so staff can explain them before they become a fee, a tow or an early check-out.

A Node.js / TypeScript agent system: it fetches a building's house rules (Markdown at a URL), asks an LLM for 5 to 8
questions, checks every question against the rules with code and a second model, runs the quiz for guests, scores it,
stores everything in SQLite, exposes a REST API and a small web UI, and traces every LLM call in Langfuse.

**Why it's built this way:** every architecture choice (the AI SDK, the LLM providers and fallback chain, the judge
model, hexagonal ports, SQLite, Fastify, Vitest, the test strategy) has its reasons, the options considered and the
trade-offs in an ADR in [`docs/adr/`](docs/adr/README.md). Product rules (scoring, question order, passing, retakes,
the most-missed report) are recorded the same way in [`docs/business/`](docs/business/README.md).

## The 5 decisions

1. **Unsupported questions:** every question quotes the house rules; code drops it if the quote isn't in the page,
   and a second model drops what the quote doesn't support. Under 5 left: regenerate once, then serve the building's
   last approved quiz, then HTTP 503 "quiz not available yet" ([ADR 0004](docs/adr/0004-validate-and-ground-every-generated-question.md), [ADR 0008](docs/adr/0008-quiz-versions-per-building.md)).
2. **Passed:** 80% or more on the guest's combined result over the whole quiz; informative only, never blocks a stay.
   The front desk sees, per guest, passed or not and each missed question with its house-rules quote ([0003](docs/business/0003-passing-score-and-front-desk-view.md)).
3. **Retakes:** a new attempt with only the missed questions, at most 3 attempts per quiz version ([0004](docs/business/0004-retakes-repeat-only-missed-questions.md)).
4. **Immutable once answered:** quiz versions (questions, options, correct answers, weights) and submitted attempts
   (selections, points, scores); new house rules create a new quiz version, a second submit returns the stored result.
5. **Most-missed list:** from first attempts only, per question the share missed and the wrong option picked most;
   the front desk puts the top rules in the reminder sent 24–48 h before check-in and reviews a rule's wording when a
   wrong option beats the right one ([0005](docs/business/0005-most-missed-report-from-first-attempts.md)).

## The brief, point by point

| The brief asks                                                     | Where                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| 1. House rules from a configurable URL, raw file or Gist           | `config/buildings.json`, both buildings on a public Gist                 |
| 2. 5 to 8 questions, 4 options, some multiple-answer               | Zod-validated generation, rules enforced in `Quiz.create`                |
| 3. Run the quiz, score 4 / 0 / proportional                        | attempts API and guest UI; scoring formula in business record 0001       |
| 4. Weighted average, weights from 1.0 growing 10%                  | `QuizWeights` and `FinalScore`, unit-tested                              |
| 5. Store questions, answers, score; attempt, immutability, reload  | SQLite, see Data flow and model                                          |
| 6. REST API, optional web UI                                       | both: the routes below and the pages above                               |
| 7. Per attempt, which questions guests miss most                   | `GET /buildings/:id/most-missed` and the front desk page                 |
| Validated, not trusted output; malformed generation doesn't crash  | Zod schema, quote check, judge, regenerate once, last approved quiz, 503 |
| Deterministic, tested scoring                                      | pure domain, unit tests                                                  |
| LLM timeout and fallback                                           | 30 s per call, Groq gpt-oss → Groq Qwen → OpenRouter GLM (ADR 0003)      |
| Secrets only as names in `.env.example`                            | yes                                                                      |
| Honest about the PoC                                               | NOT BUILT                                                                |
| Nice to have: LLM observability                                    | Langfuse (ADR 0011)                                                      |
| Nice to have: more than one generation strategy                    | full house rules and past mistakes                                       |
| Nice to have: a rerun that never repeats a question answered right | retakes contain only the missed questions                                |

## HOW TO RUN

### 1. Requirements

- **Node.js 26** (pinned in `.nvmrc`). With [nvm](https://github.com/nvm-sh/nvm): `nvm install && nvm use`. Any other
  way to get Node 26 works too; nothing else is installed globally (SQLite is Node's built-in `node:sqlite`).
- **Two free LLM API keys**: [Groq](https://console.groq.com/keys) and [OpenRouter](https://openrouter.ai/settings/keys).
  The quiz is generated by Groq models and falls back to OpenRouter (ADR 0003).
- **Optional**: a free [Langfuse](https://cloud.langfuse.com) project, to see every LLM call (see Observability below).

### 2. Configure

```sh
npm ci
cp .env.example .env
```

| Variable              | Required | What it is                                                                |
| --------------------- | -------- | ------------------------------------------------------------------------- |
| `GROQ_API_KEY`        | yes      | Groq API key                                                              |
| `OPENROUTER_API_KEY`  | yes      | OpenRouter API key                                                        |
| `PORT`                | no       | port of the API and UI (default `3000`)                                   |
| `DATABASE_PATH`       | no       | SQLite file (default `data/quiz.db`)                                      |
| `LANGFUSE_PUBLIC_KEY` | no       | Langfuse public key (`pk-lf-...`), from Langfuse > Settings > API Keys    |
| `LANGFUSE_SECRET_KEY` | no       | Langfuse secret key (`sk-lf-...`)                                         |
| `LANGFUSE_BASE_URL`   | no       | Langfuse region or self-hosted URL (default `https://cloud.langfuse.com`) |

Tracing stays off when the Langfuse keys are missing; the app runs the same.

### 3. Run

```sh
npm run build
npm start                   # API and UI on http://localhost:3000
```

| Page                        | For                                                                          |
| --------------------------- | ---------------------------------------------------------------------------- |
| http://localhost:3000       | guests: pick the building, take the quiz, see the rules to review, retake    |
| http://localhost:3000/desk  | front desk: look up a guest, read the most-missed report                     |
| http://localhost:3000/admin | staff: generate a building's quiz, or a new version focused on past mistakes |

The first quiz of a building takes about 4 to 5 seconds (two LLM calls); every later guest reuses it.

### 4. Test

```sh
npm run check               # typecheck, lint, format and all tests (unit, integration, e2e)
```

Tests never call a real LLM or Langfuse. `npm run watch` rebuilds and restarts on change.

Buildings and their house-rules URLs are in [`config/buildings.json`](config/buildings.json): adding a building is
one line, no code change. Both sample buildings are served from a public Gist (raw files), with byte-identical copies
in [`fixtures/house-rules/`](fixtures/house-rules/). Any other raw Markdown URL works the same way.

### Screenshots

The guest starts the quiz; nothing in it can stop their stay.

![Guest start page](docs/screenshots/guest-start.png)

Answering. Multiple-answer questions say "select all that apply".

![Guest answering the quiz](docs/screenshots/guest-quiz.png)

The result: the 80% mark, and each missed rule shown as a posted notice with its house-rules quote. The guest can
retake only the missed questions.

![Guest result with the rules to review](docs/screenshots/guest-result.png)

The front desk: rules guests get wrong on their first try, flagged when a wrong answer beats the right one, and a
guest lookup by reference.

![Front desk report and guest lookup](docs/screenshots/desk.png)

Staff generate a building's quiz, ordered from low to high risk, or a new version focused on past mistakes.

![Quiz admin](docs/screenshots/admin-past-mistakes.png)

![New version focused on past mistakes, with coverage](docs/screenshots/admin-past-mistakes-result.png)

On a phone:

![Guest result on a phone](docs/screenshots/guest-result-phone.png)

### Observability (Langfuse)

With the three Langfuse variables set, every LLM call is a trace in your Langfuse project
([ADR 0011](docs/adr/0011-trace-llm-calls-in-langfuse-through-opentelemetry.md)): `generate-quiz`,
`generate-quiz-past-mistakes` and `judge-questions`, each with the model, prompt, output, tokens, latency, errors and
the fallback hop, plus the house-rules URL and hash. Open your project at the URL you set (for example
https://cloud.langfuse.com or https://us.cloud.langfuse.com) and go to **Tracing**. Only quiz generation calls an
LLM; taking, submitting and reporting don't, so they add no traces. Spans are flushed every few seconds and on
shutdown.

### The API, end to end

Real run against Harbor Lofts with two synthetic guests (ids shortened, responses trimmed):

```sh
# Generate (or reuse) the building's quiz: ~3.5 s the first time, ~30 ms after
curl -s -X POST localhost:3000/buildings/harbor-lofts/quiz

# A guest starts an attempt: questions without the correct answers
curl -s -X POST localhost:3000/buildings/harbor-lofts/attempts \
  -H 'content-type: application/json' -d '{"guestReference":"guest-demo-1"}'
# 201 {"attemptId":"d3da2fed-…","quizVersion":1,"attemptNumber":1,"questions":[…5 questions]}

# Reload: same questions, same order
curl -s localhost:3000/attempts/d3da2fed-…

# Submit
curl -s -X POST localhost:3000/attempts/d3da2fed-…/submit -H 'content-type: application/json' \
  -d '{"answers":[{"questionId":"q1","optionIds":["C"]},{"questionId":"q2","optionIds":["A"]},{"questionId":"q3","optionIds":["D"]},{"questionId":"q4","optionIds":["A"]},{"questionId":"q5","optionIds":["A"]}]}'
# 200 {"score":2.8,"percentage":69.99,"combinedPercentage":69.99,"passed":false,"missedQuestions":[
#   {"id":"q2","sourceQuote":"Quiet hours are **10:00 PM to 8:00 AM** every day."},
#   {"id":"q5","sourceQuote":"Late check-out costs **$40 per hour** and must be requested before 8:00 PM the night before."}]}

# Retake: only the missed questions
curl -s -X POST localhost:3000/attempts/d3da2fed-…/retake
# 201 {"attemptId":"468d0cb3-…","attemptNumber":2,"questions":[q2,q5]}
curl -s -X POST localhost:3000/attempts/468d0cb3-…/submit -H 'content-type: application/json' \
  -d '{"answers":[{"questionId":"q2","optionIds":["B"]},{"questionId":"q5","optionIds":["A","B"]}]}'
# 200 {"attemptNumber":2,"percentage":100,"combinedPercentage":100,"passed":true,"missedQuestions":[]}

# Operations: what guests get wrong most (first attempts only)
curl -s localhost:3000/buildings/harbor-lofts/most-missed
# 200 {"buildingId":"harbor-lofts","quizVersion":1,"questions":[
#   {"id":"q2","risk":"medium","firstAttempts":2,"missedCount":2,"missedPercentage":100,
#    "mostPickedWrongOption":{"id":"A","text":"9:00 PM – 7:00 AM","count":2},"wrongOptionBeatsRight":true}, …]}
```

| Route                                            | Does                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| `GET /health`                                    | liveness                                                                       |
| `POST /buildings/:buildingId/quiz`               | the building's current quiz, generated once per house-rules version            |
| `POST /buildings/:buildingId/attempts`           | start an attempt `{ guestReference }`                                          |
| `GET /attempts/:attemptId`                       | reload: questions before submit, stored result after                           |
| `POST /attempts/:attemptId/submit`               | `{ answers: [{ questionId, optionIds }] }`; resubmit returns the stored result |
| `POST /attempts/:attemptId/retake`               | new attempt with only the missed questions                                     |
| `GET /buildings/:buildingId/most-missed`         | most-missed report for the latest quiz version                                 |
| `GET /buildings`                                 | the configured buildings (for the UI)                                          |
| `POST /buildings/:buildingId/quiz/past-mistakes` | new quiz version focused on the rules guests missed most (staff)               |

Errors: `400` invalid input, `404` unknown building or attempt, `409` the state forbids it (attempt already
submitted, nothing to retake, 3 attempts reached; for past mistakes: fewer than 5 first attempts, or no rule missed by
30% of guests), `422` answers that don't fit the attempt, `503` no quiz yet and generation failed.

### Data flow and model

```
house rules URL ─fetch─▶ hash unchanged? ─yes─▶ reuse saved quiz
                           │ no
                           ▼
        generate (LLM, Zod schema) ─▶ quote check (code) ─▶ judge (second LLM) ─▶ order by risk ─▶ save version N+1
guest ─▶ attempt (fixed quiz version) ─▶ submit: score, freeze ─▶ retake missed ─▶ combined result, passed
first attempts ─▶ most-missed report
```

Tables: `quizzes` (building, version, house-rules hash, strategy, generating and judging model), `questions` (text, quote,
risk, position, weight), `question_options`, `attempts` (guest, quiz, attempt number, score, submitted at), `answers`
(points per question), `answer_selections` (options picked). An attempt is one guest answering one quiz version;
nothing is updated after submit, and a reload reads the stored rows instead of regenerating or rescoring. Before submit,
the guest page also keeps the options already marked on the device (`localStorage`, one draft per attempt), so a
reload or a dropped connection loses nothing; the draft is cleared once the answers are sent.

Scoring: a question scores `4 × max(0, right picks − wrong picks) / right options` (single-answer is the same formula:
4 or 0; [0001](docs/business/0001-multiple-answer-scoring.md)). Weights grow 10% per question from 1.0, and questions
are ordered low to high risk so costly rules weigh most ([0002](docs/business/0002-order-questions-by-risk.md)). Final
score = Σ weight × score / Σ weight. Pure, deterministic and unit-tested.

Two generation strategies: **full house rules** (the default, whenever a building has no quiz or its house rules
changed) and **past mistakes** (on a staff request, once at least 5 guests have answered and a rule was missed by at
least 30% of them: a new version reinforces the up to 5 most-missed rules, through the same quote check and judge,
and reports in code how many of them the new questions cover).

Architecture: hexagonal at the volatile edges only (LLM, house rules, storage behind ports; pure domain; thin Fastify
routes validating with Zod). Every decision is an ADR in [`docs/adr/`](docs/adr/README.md) or a business record in
[`docs/business/`](docs/business/README.md).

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
