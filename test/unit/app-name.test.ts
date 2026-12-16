import { describe, expect, it } from "vitest";
import { APP_NAME } from "../../src/app-name.ts";

describe("unit project", () => {
    it("names the app", () => {
        expect(APP_NAME).toBe("pre-arrival-quiz");
    });
});
