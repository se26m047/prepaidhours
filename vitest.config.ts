import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { WORKERS } from "./tests/test-env";

// Integrationstests laufen gegen eine echte PostgreSQL (TEST_DATABASE_URL), nicht gegen einen Mock.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/{unit,integration}/**/*.test.ts"],
    env: {
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
      BETTER_AUTH_URL: "http://localhost:3000",
      BREVO_API_KEY: "", // Tests verschicken nie echte E-Mails
      TZ: "UTC", // wie auf dem Server
    },
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/worker-setup.ts"],
    maxWorkers: WORKERS,
    minWorkers: 1,
    testTimeout: 30_000, // Argon2 ist absichtlich langsam
    coverage: {
      provider: "v8",
      // Seiten und Oberfläche prüfen die E2E-Tests im Browser, hier zählt die Logik
      include: ["src/lib/**", "src/modules/**", "src/app/api/**"],
      reporter: ["text", "html"],
    },
  },
});
