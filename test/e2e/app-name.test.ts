import { describe, expect, it } from "vitest";
import { APP_NAME } from "../../src/app-name.ts";

describe("e2e project", () => {
    it("loads app code from src", () => {
        expect(APP_NAME).toBe("pre-arrival-quiz");
    });
});
