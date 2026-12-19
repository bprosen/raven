import { defineConfig, devices } from "@playwright/test"

/**
 * End-to-end tests against the production build and a real SQLite database.
 *
 * - `pnpm e2e` runs them in Docker (docker-compose.yml, profile "e2e"): BASE_URL points at a
 *   throwaway app container with an empty database.
 * - `pnpm e2e:local` builds and serves the app here on port 3100 with a fresh `data/e2e.db`.
 *   Needs browsers once: `pnpm exec playwright install chromium`.
 *
 * Tests share one database and run one at a time, so each test creates the data it checks
 * (unique names) and never depends on another test's leftovers.
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3100"
const ci = Boolean(process.env.CI)

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["list"], ["html", { open: "never" }]] : [["list"], ["html", { open: "on-failure" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    timezoneId: "UTC",
    locale: "en-US",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /smoke\.spec\.ts/ },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "rm -f data/e2e.db* && pnpm build && node scripts/serve.ts",
        url: `${baseURL}/healthz`,
        env: { PORT: "3100", DATABASE_URL: "file:./data/e2e.db" },
        reuseExistingServer: false,
        timeout: 120_000,
      },
})
