import { defineConfig } from "@playwright/test";
import { BASE_URL, E2E_DATABASE_URL, PORT } from "./tests/e2e/env";

// E2E: echter Browser gegen den Produktions-Build, mit eigener Datenbank (docs/testing.md).
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0, // ein Test, der nur manchmal grün ist, soll auffallen
  timeout: 240_000, // großzügig, damit ein ausgelasteter Rechner keine falschen Fehler erzeugt
  expect: { timeout: 45_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "de-AT",
    timezoneId: "Europe/Vienna",
    trace: "retain-on-failure",
    channel: process.env.PW_CHANNEL || undefined, // z. B. "chrome" für den installierten Browser
  },
  webServer: {
    command: `npx tsx tests/e2e/prepare.ts && npx next start -H 127.0.0.1 -p ${PORT}`,
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      BETTER_AUTH_URL: BASE_URL,
      BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234",
      BREVO_API_KEY: "", // Tests verschicken nie echte E-Mails
    },
  },
});
