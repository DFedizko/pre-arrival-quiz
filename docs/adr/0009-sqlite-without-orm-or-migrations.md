---
status: accepted
date: 2026-12-16
---

# SQLite without an ORM or migrations

## Context and Problem Statement

Quizzes are stored as immutable versions per building (ADR-0008), and attempts will follow. The `QuizRepository`
port (ADR-0002) needs a real database behind it. Which database do we use, how do we talk to it, and how does
its schema evolve?

## Decision Drivers

- About five tables: quizzes, questions and options now, attempts and answers later.
- Proof-of-concept data is disposable: losing the local database only costs a regeneration.
- No server to install: the app must run with `npm start`.
- Integration tests run against a real database, not a mock (ADR-0006).
- No new dependency and no native build step.
- The person rejects extra layers between the code and the database.

## Considered Options

- An ORM with automatic migrations (Prisma, Drizzle)
- Plain SQL with versioned migrations
- Plain SQL with one `schema.sql`

## Decision Outcome

Chosen option: "Plain SQL with one `schema.sql`". SQLite is reached through Node's built-in `node:sqlite`. The
schema lives in `src/adapters/persistence/schema.sql`, written with `CREATE TABLE IF NOT EXISTS`, and is applied
each time the adapter opens the database. Production uses `data/quiz.db`, which is not committed; tests use
`:memory:` or a temporary file. A schema change means deleting `data/quiz.db`.

The repository speaks only in domain objects: `QuizRepositorySqliteAdapter` maps a whole `Quiz` aggregate to rows
and back, and saves it in one transaction.

### Consequences

- Good, because it adds zero dependencies: `node:sqlite` ships with Node 26.
- Good, because the schema and queries are plain SQL that anyone can read and run.
- Good, because integration tests use the same database engine as the app, in milliseconds.
- Bad, because there is no migration history: a schema change wipes local data.
- Bad, because SQLite allows one writer at a time, which limits concurrent writes.

## Pros and Cons of the Options

### An ORM with automatic migrations (Prisma, Drizzle)

- Good, because the schema is typed in TypeScript and migrations are generated.
- Bad, because it adds dependencies, a generation step and, for Prisma, a native engine.
- Bad, because it puts a layer between the code and SQL that five tables do not need.

### Plain SQL with versioned migrations

- Good, because schema changes keep existing data.
- Bad, because it needs a migration runner and a migrations table for data we can throw away.

### Plain SQL with one `schema.sql`

- Good, because it is the least code: one file, applied at startup.
- Bad, because it cannot change a table that already exists.

## More Information

Moving to Postgres in production adds versioned SQL migrations (for example Drizzle Kit or node-pg-migrate)
behind the same `QuizRepository` port, with no change to the domain or the use cases.
