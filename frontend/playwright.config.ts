import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const external = process.env.TERUS_TEST_URL;
const backendMode = process.env.TERUS_TEST_MODE === "backend";
const frontendPort = process.env.TERUS_TEST_PORT || (backendMode ? "53000" : "3000");
const apiPort = process.env.TERUS_API_PORT || "53516";
const baseURL = external || `http://127.0.0.1:${frontendPort}`;
const dataDirectory = join(mkdtempSync(join(tmpdir(), "terus-e2e-")), "data");
const apiUrl = `http://127.0.0.1:${apiPort}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: !backendMode,
  workers: backendMode ? 1 : 3,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 8000 },
  use: { baseURL, trace: "retain-on-failure" },
  webServer: external ? undefined : backendMode ? [
    {
      command: `dotnet run --no-build --no-launch-profile --project ../backend/src/TerusTech.Api/TerusTech.Api.csproj --urls ${apiUrl}`,
      url: `${apiUrl}/health`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: { ASPNETCORE_ENVIRONMENT: "Development", TERUS_DATA_DIR: dataDirectory },
    },
    {
      command: `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port ${frontendPort}`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { TERUS_API_URL: apiUrl },
    },
  ] : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone-webkit", use: { ...devices["iPhone 15"], defaultBrowserType: "webkit" } },
  ],
});
