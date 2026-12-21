import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/visual",
  snapshotDir: "./tests/visual/snapshots",
  fullyParallel: true,
  workers: process.env.CI ? 8 : undefined,
  retries: 0,
  reporter: "list",
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      maxDiffPixelRatio: 0.02,
      threshold: 0.05,
    },
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 900, height: 700 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    locale: "en-US",
    timezoneId: "UTC",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // The fixture server is started and stopped by the test:visual npm script
  // (see package.json). Spawning it via Playwright's own webServer option
  // consistently added ~2 minutes of startup delay in WSL, so only reuse it
  // here if it is already running.
  webServer: {
    command: "node tests/fixture-server.mjs",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
