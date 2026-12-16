import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export const FIXTURES_DIR = new URL("../../../fixtures/house-rules/", import.meta.url);

export const FIXTURE_FILES = ["house-rules-harbor-lofts.md", "house-rules-pine-court.md"] as const;

export type FixtureFile = (typeof FIXTURE_FILES)[number];

export const readFixture = (file: FixtureFile) => readFile(new URL(file, FIXTURES_DIR));

export const hashFixture = async (file: FixtureFile) =>
    createHash("sha256")
        .update(await readFixture(file))
        .digest("hex");
