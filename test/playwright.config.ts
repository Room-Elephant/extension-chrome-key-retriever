import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  outputDir: "results",
  timeout: 20_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  projects: [
    { name: "chromium", testIgnore: "firefox/**" },
    // Each test starts its own Firefox. The first start is slow, and so are too many at once.
    { name: "firefox", testMatch: "firefox/**/*.spec.ts", workers: 2, timeout: 60_000 },
  ],
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "report" }]] : "list",
});
