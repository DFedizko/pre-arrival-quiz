import { defineConfig } from "vitest/config";

const TEST_LEVELS = ["unit", "integration", "e2e"] as const;

const defineLevel = (level: (typeof TEST_LEVELS)[number]) => ({
    test: { name: level, include: [`test/${level}/**/*.test.ts`] },
});

export default defineConfig({
    test: {
        projects: TEST_LEVELS.map(defineLevel),
        coverage: { provider: "v8", include: ["src/**/*.ts"], reportsDirectory: "coverage" },
    },
});
