import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Integrationstests laufen gegen eine echte PostgreSQL (TEST_DATABASE_URL), nicht gegen einen Mock.
const testDb = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/prepaidhours_test";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    env: {
      DATABASE_URL: testDb,
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
      BETTER_AUTH_URL: "http://localhost:3000",
    },
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
  },
});
