import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BuildingCatalogJsonAdapter } from "../../../../../../src/adapters/config/building-catalog-json-adapter.ts";
import { buildApp } from "../../../../../../src/adapters/http/build-app.ts";
import { QuizRepositorySqliteAdapter } from "../../../../../../src/adapters/persistence/quiz-repository-sqlite-adapter.ts";
import type { QuizGeneration } from "../../../../../../src/application/ports/quiz-generator.ts";
import { GenerateQuiz } from "../../../../../../src/application/use-cases/generate-quiz.ts";
import { FixtureHouseRulesSource } from "../../../../../__fakes__/fixture-house-rules-source.fake.ts";
import { PINE_COURT_QUESTIONS } from "../../../../../__fixtures__/generated-quizzes.fixture.ts";
import { StubQuestionJudge } from "../../../../../__stubs__/question-judge.stub.ts";
import { StubQuizGenerator } from "../../../../../__stubs__/quiz-generator.stub.ts";

export type QuizServer = {
    readonly url: string;
    readonly generator: StubQuizGenerator;
    readonly stop: () => Promise<void>;
};

export const PINE_COURT_GENERATION: QuizGeneration = {
    modelName: "stub/generator",
    quiz: { questions: PINE_COURT_QUESTIONS },
};

export const startQuizServer = async (
    generations: readonly (QuizGeneration | Error)[] = [PINE_COURT_GENERATION],
): Promise<QuizServer> => {
    const folder = join(tmpdir(), `quiz-e2e-${randomUUID()}`);
    const generator = new StubQuizGenerator(generations);
    const generateQuiz = new GenerateQuiz(
        new BuildingCatalogJsonAdapter(),
        new FixtureHouseRulesSource(),
        generator,
        new StubQuestionJudge(),
        new QuizRepositorySqliteAdapter(join(folder, "quiz.db")),
    );
    const app = buildApp({ generateQuiz });
    const url = await app.listen({ port: 0, host: "127.0.0.1" });
    const stop = async () => {
        await app.close();
        await rm(folder, { recursive: true, force: true });
    };
    return { url, generator, stop };
};
