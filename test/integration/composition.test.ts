import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AttemptNotFoundError } from "../../src/application/errors/attempt-not-found-error.ts";
import { BuildingNotFoundError } from "../../src/application/errors/building-not-found-error.ts";
import { GenerateQuiz } from "../../src/application/use-cases/generate-quiz.ts";
import { GenerateQuizFromPastMistakes } from "../../src/application/use-cases/generate-quiz-from-past-mistakes.ts";
import { GetAttempt } from "../../src/application/use-cases/get-attempt.ts";
import { GetMostMissedReport } from "../../src/application/use-cases/get-most-missed-report.ts";
import { ListBuildings } from "../../src/application/use-cases/list-buildings.ts";
import { StartAttempt } from "../../src/application/use-cases/start-attempt.ts";
import { StartRetake } from "../../src/application/use-cases/start-retake.ts";
import { SubmitAttempt } from "../../src/application/use-cases/submit-attempt.ts";
import { createUseCases } from "../../src/composition.ts";

const folder = join(tmpdir(), `quiz-${randomUUID()}`);

afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
});

describe("createUseCases", () => {
    it("wires every use case to the real building catalog and one SQLite file", async () => {
        const databasePath = join(folder, "quiz.db");

        const useCases = createUseCases(databasePath);

        expect(existsSync(databasePath)).toBe(true);
        expect(useCases).toMatchObject({
            generateQuiz: expect.any(GenerateQuiz),
            generateQuizFromPastMistakes: expect.any(GenerateQuizFromPastMistakes),
            startAttempt: expect.any(StartAttempt),
            getAttempt: expect.any(GetAttempt),
            submitAttempt: expect.any(SubmitAttempt),
            startRetake: expect.any(StartRetake),
            getMostMissedReport: expect.any(GetMostMissedReport),
            listBuildings: expect.any(ListBuildings),
        });
        await expect(useCases.generateQuiz.execute({ buildingId: "nowhere-towers" })).rejects.toThrow(
            BuildingNotFoundError,
        );
        await expect(useCases.getAttempt.execute({ attemptId: "missing" })).rejects.toThrow(AttemptNotFoundError);
    });
});
