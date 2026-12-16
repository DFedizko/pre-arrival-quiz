---
name: writing-tests
description: Project rules for tests and test doubles in pre-arrival-quiz (Vitest, TDD, AAA, FIRST, fakes, stubs, mocks, fixtures).
when_to_use: Writing, changing, moving or reviewing a test (`*.test.ts`, `test/unit`, `test/integration`, `test/e2e`) or a test double (`__fakes__`, `__stubs__`, `__mocks__`, `__fixtures__`); and before writing any production code, since TDD starts with a failing test.
paths:
    - "test/**"
    - "**/*.test.ts"
---

# Writing tests

The project's code rules (CLAUDE.md) apply to tests too: no comments, no loops, names of at most 30 characters.

## TDD, the Kent Beck way

Never write production code without a failing test that asks for it. Only write code to make a failing test pass.

Kent Beck's Canon TDD:

1. Write a list of the test scenarios you want to cover.
2. Turn exactly one item on the list into a concrete, runnable test.
3. Change the code to make that test (and all previous tests) pass, adding items to the list as you find them.
4. Optionally refactor to improve the design.
5. Until the list is empty, go back to step 2.

- Red, green, refactor. Watch the test fail first, and for the right reason (an assertion, not a typo).
- Make it run, then make it right: don't mix refactoring into making the test pass, and never refactor on red.
- In the refactor step, remove duplication between the code and the tests, and within the code; keep every test green.

## Arrange, Act, Assert

Every test has three blocks in this order, separated by one blank line, without comments. It tests one behaviour,
with one Act. When Arrange is a single obvious line, it may sit in the Act.

```ts
it("serves a fixture for any URL ending with its file name", async () => {
    const source = new FixtureHouseRulesSource();

    const rules = await source.fetch("http://localhost/house-rules-pine-court.md");

    expect(rules.contentHash).toBe(await hashFixture("house-rules-pine-court.md"));
});
```

Name the test after the behaviour, as a sentence (`"rejects an unknown URL"`), not after the method.

## FIRST

- **Fast**: a unit test runs in milliseconds; no network, no sleeps.
- **Independent (Isolated)**: no test depends on another's order or leftovers; each builds its own state.
- **Repeatable**: same result on any machine, any time, offline; fix clocks and ids, never use real time or randomness unchecked.
- **Self-validating**: it passes or fails by its assertions; nobody reads a log to decide.
- **Timely**: written first, before the code it tests (the TDD rules above).

## Test doubles

A double implements the same port (TypeScript interface in `src/application/ports/`) as the real adapter, so the
type system checks it against the real contract:

```ts
export class FixtureHouseRulesSource implements HouseRulesSource {
    async fetch(url: string): Promise<HouseRules> { ... }
}
```

Use a double instead of the real thing for anything that costs money or is outside our control: LLM APIs and
other third-party services. Tests never call a real LLM. Prefer fakes and stubs injected through a port over
`vi.mock` module mocking; use `vi.mock` only where there is no port to inject through.

Each kind has its own folder, next to the tests that use it:

| Folder          | Holds                                                                                                                | File name            |
| --------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `__fakes__/`    | working lightweight implementations of a port (in-memory repository, a house-rules source serving the fixture files) | `<thing>.fake.ts`    |
| `__stubs__/`    | implementations of a port that return canned answers                                                                 | `<thing>.stub.ts`    |
| `__mocks__/`    | only Vitest `vi.mock` module mocks (Vitest gives this name a meaning)                                                | `<thing>.ts`         |
| `__fixtures__/` | test data and data builders (generated quizzes, question builders)                                                   | `<thing>.fixture.ts` |

- A double used by tests in one folder lives in that folder: `test/unit/domain/__fixtures__/questions.fixture.ts`.
- One shared across folders or levels lives in their nearest common ancestor: `test/__fixtures__/generated-quizzes.fixture.ts`.
  When a second folder starts using a double, move it up with `git mv`.
- Only `*.test.ts` files are tests; doubles never end in `.test.ts`.
- A double with logic of its own (a fake) gets its own test, like `test/integration/fixture-house-rules-source-fake.test.ts`.

A builder takes only what the test cares about and defaults the rest:

```ts
export const buildQuestion = (id: string, correctOptionIds: readonly string[] = ["A"]) =>
    new Question({ id, text: `Question ${id}`, sourceQuote: `Quote for ${id}`, options: OPTIONS, correctOptionIds });
```

## Real infrastructure in integration and e2e tests

Integration and e2e tests use real infrastructure we run ourselves. Only paid or external APIs get doubles.

- A real database created for the test run: SQLite in a temp file or in memory, migrated like production.
- A real HTTP server on port 0 (the OS picks a free port), closed in `afterAll`.
- A local `node:http` server instead of the internet, as in `house-rules-source-http-adapter.test.ts`:

```ts
const listen = async (server: Server) => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};
```

- An LLM is replaced with a fake or stub of its port, or the AI SDK with a mocked model, never a real call.

## Data hygiene

- A test creates the data it changes, with ids unique to the run (`randomUUID()`), so runs never collide.
- It removes only what it created, in `afterEach` or `afterAll`, by those ids.
- It never truncates tables or deletes shared data or data it didn't create.
- It leaves the database as it found it.
- All data is synthetic: never real guest data. Never edit `fixtures/house-rules/`.

## Where tests live and how to run them

- `test/<level>/` mirroring `src/`: `unit` (pure domain, no I/O), `integration` (one adapter against its real
  dependency), `e2e` (the REST API end to end, with doubles only for paid or external APIs).
- One file: `npx vitest run test/unit/domain/quiz.test.ts`; one level: `npm run test:unit`.
- `npm run check` before every commit.
