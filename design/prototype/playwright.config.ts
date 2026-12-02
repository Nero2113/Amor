import { defineConfig } from "@playwright/test";

/** Captures the clickable prototype from the running app (see design/prototype/README.md). */
export default defineConfig({
  testDir: ".",
  testMatch: /capture\.spec\.ts/,
  workers: 1,
  timeout: 15 * 60_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    trace: "off",
  },
});
