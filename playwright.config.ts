import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3199",
    channel: "chrome",
    headless: true,
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm.cmd run start -- -p 3199",
    url: "http://127.0.0.1:3199",
    reuseExistingServer: false,
    timeout: 60000,
    env: {
      DISABLE_KEYLESS_CLOUD_AI: "1",
    },
  },
});
