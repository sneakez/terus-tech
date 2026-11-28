import { defineConfig, devices } from "@playwright/test";

const external = process.env.TERUS_TEST_URL;
const baseURL = external || "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 8000 },
  use: { baseURL, trace: "retain-on-failure" },
  webServer: external ? undefined : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone-webkit", use: { ...devices["iPhone 15"], defaultBrowserType: "webkit" } },
  ],
});
