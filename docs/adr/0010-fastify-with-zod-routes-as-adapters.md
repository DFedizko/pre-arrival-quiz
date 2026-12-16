---
status: accepted
date: 2026-12-16
---

# Fastify with Zod, routes as inbound adapters

## Context and Problem Statement

The app needs a REST API: the front desk and the guest app call it to get a building's quiz, and later to take
attempts and read the most-missed report. ADR-0002 keeps the HTTP framework out of the ports and asks for thin
route handlers that call the use cases. The application already validates inputs with Zod schemas in
`src/application/schemas/`. Which web framework do we use, and where do the routes live?

## Decision Drivers

- Routes stay thin: validate the input, call the use case's `execute`, return its output DTO.
- Reuse the application's Zod schemas for request validation, with no second schema language.
- Typed requests from those schemas, without hand-written casts.
- `src/application/` never depends on the web framework (ADR-0002).
- e2e tests start the real server on port 0 with fake LLM adapters (ADR-0006).
- A mature, maintained framework with TypeScript types included.

## Considered Options

- Express 5
- Hono
- Fastify with `fastify-type-provider-zod`
- Routes in `src/application/routes/`

## Decision Outcome

Chosen option: "Fastify with `fastify-type-provider-zod`", the person's choice. Fastify 5 validates requests
against a route schema out of the box, and the type provider lets that schema be one of our Zod schemas, so the
handler receives typed, already parsed input.

Routes are inbound adapters in `src/adapters/http/routes/`, one file per resource, each a Fastify plugin. A
route declares the application's Zod schema (for example `generateQuizInputSchema` for the params) and returns
`useCase.execute(input)`. `buildApp` in `src/adapters/http/` receives the use cases, so tests can pass ones
wired with fakes, sets the Zod validator and serializer compilers, and installs one error handler that maps
errors to HTTP statuses with a `{ "error": "<message>" }` body. `src/index.ts` composes the real adapters and
starts the server.

### Consequences

- Good, because request validation reuses the application's Zod schemas, so a rule is written once.
- Good, because route handlers are typed from those schemas and stay one line long.
- Good, because the application layer has no import of Fastify; only `src/adapters/http/` and `src/index.ts` do.
- Good, because errors are mapped to statuses in one place, and a 500 never leaks a stack or internal details.
- Good, because Fastify ships its types, a logger and a clean `close()` for shutdown.
- Bad, because it adds 15 direct dependencies, and Fastify's default Ajv validator is installed but unused.
- Bad, because `fastify-type-provider-zod` declares `@fastify/swagger` and `openapi-types` as required peers:
  npm installs them although nothing imports them at runtime (only its type declarations do).
- Bad, because the type provider is a community package, and its major versions follow Zod's API changes.
- Bad, because changing the framework would touch every route file (accepted in ADR-0002).

## Pros and Cons of the Options

### Express 5

- Good, because it is the most widely known Node web framework.
- Bad, because it pulls 28 direct dependencies.
- Bad, because its types live in a separate `@types/express` package.
- Bad, because Zod validation and typed requests must be written by hand in each route or a custom middleware.

### Hono

- Good, because it has zero dependencies and runs on any JavaScript runtime.
- Good, because its official Zod validator gives typed requests.
- Neutral, because on Node it needs the `@hono/node-server` adapter.

### Fastify with `fastify-type-provider-zod`

- Good, because it is mature, fast, and validates requests against a schema natively.
- Good, because the Zod type provider gives typed requests from our existing schemas.
- Bad, because of the extra dependencies and the unused peer packages above.

### Routes in `src/application/routes/`

- Good, because routes would sit next to the use cases they call.
- Bad, because the application layer would depend on the web framework, against ADR-0002.

## More Information

An OpenAPI document can be added later with `@fastify/swagger` and the type provider's `jsonSchemaTransform`,
from the same Zod schemas.
