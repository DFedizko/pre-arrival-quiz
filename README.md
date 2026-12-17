# pre-arrival-quiz

Before arrival, every guest of a building gets a short quiz generated from that building's house rules. The point is
not to grade guests: it tells the front desk which rules guests misunderstand (parking, noise, check-in, deposits),
so staff can explain them before they become a fee, a tow or an early check-out.

A Node.js / TypeScript backend: it fetches a building's house rules (Markdown at a URL), asks an LLM for 5 to 8
questions, checks every question against the rules, runs the quiz for guests, scores it, stores everything in SQLite
and exposes a REST API.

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

## HOW TO RUN

Requirements: Node 26 (`.nvmrc`), a free [Groq](https://console.groq.com/keys) API key and a free
[OpenRouter](https://openrouter.ai/settings/keys) API key.

```sh
nvm use
npm ci
cp .env.example .env        # fill GROQ_API_KEY and OPENROUTER_API_KEY
npm run build
npm start                   # http://localhost:3000, data in data/quiz.db
```

Open http://localhost:3000 for guests, http://localhost:3000/desk for the front desk and
http://localhost:3000/admin to generate quizzes.

Optional, to trace every LLM call in Langfuse (tracing stays off when the keys are missing):

- `LANGFUSE_PUBLIC_KEY`: the project's public key (`pk-lf-...`), from Langfuse > Settings > API Keys
- `LANGFUSE_SECRET_KEY`: the project's secret key (`sk-lf-...`)
- `LANGFUSE_BASE_URL`: the Langfuse region or self-hosted URL (default `https://cloud.langfuse.com`)

Other commands: `npm run check` (typecheck, lint, format, all tests), `npm test`, `npm run watch`.
Tests never call a real LLM. Buildings and their house-rules URLs are in [`config/buildings.json`](config/buildings.json):
adding a building is one line, no code change. Both sample buildings are served from a public Gist
(raw files), with byte-identical copies in [`fixtures/house-rules/`](fixtures/house-rules/).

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

| Route                                    | Does                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /health`                            | liveness                                                                       |
| `POST /buildings/:buildingId/quiz`       | the building's current quiz, generated once per house-rules version            |
| `POST /buildings/:buildingId/attempts`   | start an attempt `{ guestReference }`                                          |
| `GET /attempts/:attemptId`               | reload: questions before submit, stored result after                           |
| `POST /attempts/:attemptId/submit`       | `{ answers: [{ questionId, optionIds }] }`; resubmit returns the stored result |
| `POST /attempts/:attemptId/retake`       | new attempt with only the missed questions                                     |
| `GET /buildings/:buildingId/most-missed` | most-missed report for the latest quiz version                                 |

Errors: `400` invalid input, `404` unknown building or attempt, `409` the attempt's state forbids it (already
submitted, nothing to retake, 3 attempts reached), `422` answers that don't fit the attempt, `503` no quiz yet and
generation failed.

### Data flow and model

```
house rules URL ─fetch─▶ hash unchanged? ─yes─▶ reuse saved quiz
                           │ no
                           ▼
        generate (LLM, Zod schema) ─▶ quote check (code) ─▶ judge (second LLM) ─▶ order by risk ─▶ save version N+1
guest ─▶ attempt (fixed quiz version) ─▶ submit: score, freeze ─▶ retake missed ─▶ combined result, passed
first attempts ─▶ most-missed report
```

Tables: `quizzes` (building, version, house-rules hash, generating and judging model), `questions` (text, quote,
risk, position, weight), `question_options`, `attempts` (guest, quiz, attempt number, score, submitted at), `answers`
(points per question), `answer_selections` (options picked). An attempt is one guest answering one quiz version;
nothing is updated after submit, and a reload reads the stored rows instead of regenerating or rescoring.

Scoring: a question scores `4 × max(0, right picks − wrong picks) / right options` (single-answer is the same formula:
4 or 0; [0001](docs/business/0001-multiple-answer-scoring.md)). Weights grow 10% per question from 1.0, and questions
are ordered low to high risk so costly rules weigh most ([0002](docs/business/0002-order-questions-by-risk.md)). Final
score = Σ weight × score / Σ weight. Pure, deterministic and unit-tested.

Architecture: hexagonal at the volatile edges only (LLM, house rules, storage behind ports; pure domain; thin Fastify
routes validating with Zod). Every decision is an ADR in [`docs/adr/`](docs/adr/README.md) or a business record in
[`docs/business/`](docs/business/README.md).

## ASSUMPTIONS

- A quiz belongs to a building, not a guest: every guest of a building takes its latest quiz version, so results are
  comparable and the LLM runs once per house-rules change, not per guest.
- Guests are identified by an opaque `guestReference` from the booking system; no names or personal data are stored.
- All guest data is synthetic.
- "Passed" is informative: platforms ask guests to acknowledge house rules but don't block stays on a test.
- The front desk reads JSON from the API; a UI was optional and isn't built.
- Free model tiers are enough for a proof of concept (Groq: 10 requests/min, 100/day per model).

## NOT BUILT

This is a proof of concept. Not built, or built in the simplest way that works:

- **No authentication or authorization**: anyone who can reach the API can read reports and start attempts.
- **No UI**: the API is used with curl.
- **SQLite with no migrations** ([ADR 0009](docs/adr/0009-sqlite-without-orm-or-migrations.md)): a schema change
  means deleting `data/quiz.db`; production would use Postgres with versioned migrations behind the same ports.
- **Prompt injection**: house rules are wrapped in tags and the prompt treats them as data, but a malicious page could
  still steer the model. The quote check and the judge limit what reaches guests; tags inside the page are not escaped.
- **One generation strategy** (whole page, ordered by risk); no per-section or past-mistakes strategy.
- **No load testing**; one process, one SQLite writer.
- **The judge and the risk tags are model judgements**: proven on a few live runs, not measured with an eval set.
- The most-missed percentages are unreliable with few guests; there is no minimum sample size.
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
- Set code rules for the agents (no comments, no magic values, no loops, use cases with one `execute`, parameter
  properties) and checked every change against them.

## TIME SPENT

_To fill in._
