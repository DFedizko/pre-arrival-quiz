import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { BuildingNotFoundError } from "../../src/application/errors/building-not-found-error.ts";
import { GenerateQuiz } from "../../src/application/use-cases/generate-quiz.ts";
import { createGenerateQuiz } from "../../src/composition.ts";

const folder = join(tmpdir(), `quiz-${randomUUID()}`);

afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
});

describe("createGenerateQuiz", () => {
    it("wires GenerateQuiz to the real building catalog and a SQLite file", async () => {
        const databasePath = join(folder, "quiz.db");

        const generateQuiz = createGenerateQuiz(databasePath);

        expect(generateQuiz).toBeInstanceOf(GenerateQuiz);
        expect(existsSync(databasePath)).toBe(true);
        await expect(generateQuiz.execute({ buildingId: "nowhere-towers" })).rejects.toThrow(BuildingNotFoundError);
    });
});
