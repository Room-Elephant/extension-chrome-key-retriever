import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 20_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  projects: [
    { name: "chromium", testIgnore: "firefox/**" },
    // Each test starts its own Firefox, and too many at once make them slow.
    { name: "firefox", testMatch: "firefox/**/*.spec.ts", workers: 2 },
  ],
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
});
