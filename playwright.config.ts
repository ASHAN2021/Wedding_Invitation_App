import { config } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

// Tests sign in with the seeded accounts, so they need SEED_ADMIN_PASSWORD from .env.local.
config({ path: [".env.local", ".env"], quiet: true });

const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * E2E tests run against `npm run dev` (started automatically unless E2E_BASE_URL is set).
 * They need a seeded database: `npm run db:local` (or docker compose up -d) + `npm run db:seed`.
 * The "setup" project signs in once per role and saves the session in playwright/.auth/.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // `next dev` compiles each page on first visit, so allow more time than the defaults.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000, // first `next dev` compile can be slow on a cold machine
      },
});
