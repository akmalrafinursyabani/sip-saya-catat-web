import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
const apiDir = process.env.E2E_API_DIR || path.resolve(process.cwd(), "../api");
const hasSiblingApi = fs.existsSync(path.join(apiDir, "package.json"));

const webServers = [];
if (hasSiblingApi) {
  webServers.push({
    command: "npm start",
    cwd: apiDir,
    url: "http://127.0.0.1:1411/api/v1/health",
    reuseExistingServer: !isCI,
    timeout: 60_000,
  });
}

webServers.push({
  command: "npm run dev -- --host 127.0.0.1 --port 5173",
  url: "http://127.0.0.1:5173",
  reuseExistingServer: !isCI,
  timeout: 60_000,
});

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: {
    timeout: 6_000,
  },
  // Keep 1 worker so tests against local SQLite stay deterministic with zero lock contention
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],

  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      name: "desktop-chromium",
      testIgnore: /.*\.mobile\.spec\.js/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "mobile-chromium",
      testMatch: /.*\.mobile\.spec\.js/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],

  webServer: webServers,
});
