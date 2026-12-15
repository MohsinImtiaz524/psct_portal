import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
 testDir: "./tests/e2e", fullyParallel: true, forbidOnly: !!process.env.CI,
 retries: process.env.CI ? 2 : 0,
 use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
 projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
 webServer: [
  { command: "node node_modules/next/dist/bin/next start --port 3100", url: "http://127.0.0.1:3100", env: { UI_PREVIEW_ENABLED: "1", APP_URL: "http://127.0.0.1:3100", AUTH_URL: "http://127.0.0.1:3100" }, reuseExistingServer: false, timeout: 120000 },
  { command: "node node_modules/next/dist/bin/next start --port 3101", url: "http://127.0.0.1:3101", env: { UI_PREVIEW_ENABLED: "0", APP_URL: "http://127.0.0.1:3101", AUTH_URL: "http://127.0.0.1:3101" }, reuseExistingServer: false, timeout: 120000 },
 ],
});
