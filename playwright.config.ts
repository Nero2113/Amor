import { defineConfig, devices } from "@playwright/test";
import { FAKE_PAYSTACK, TEST_CRON_SECRET, TEST_PAYSTACK_SECRET } from "./tests/e2e/support/jobs";

const SITE_URL = "http://localhost:3000";
const MEMBER_STATE = "tests/.auth/member.json";
/** Tests that flip the verification switch for the whole database run last, on their own. */
const GATE = /people-gate\.spec\.ts/;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: SITE_URL, trace: "off" },
  projects: [
    // Signs a test member in once; the viewport projects reuse that session (tests/.auth).
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "mobile-360",
      dependencies: ["setup"],
      testIgnore: GATE,
      use: {
        storageState: MEMBER_STATE,
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "mobile-390",
      dependencies: ["setup"],
      testIgnore: GATE,
      use: {
        storageState: MEMBER_STATE,
        ...devices["iPhone 13"],
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "desktop-1440",
      dependencies: ["setup"],
      testIgnore: GATE,
      use: { storageState: MEMBER_STATE, viewport: { width: 1440, height: 900 } },
    },
    {
      name: "gate",
      testMatch: GATE,
      dependencies: ["mobile-360", "mobile-390", "desktop-1440"],
      use: { viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: [
    {
      // A stand-in Paystack: tests never call the real one or move real money.
      command: "node tests/e2e/support/fake-paystack.mjs",
      url: `${FAKE_PAYSTACK}/health`,
      reuseExistingServer: !process.env.CI,
      env: { PAYSTACK_SECRET_KEY: TEST_PAYSTACK_SECRET },
    },
    {
      command: "pnpm build && pnpm start",
      url: SITE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        SITE_HOST: "localhost:3000",
        APP_HOST: "app.localhost:3000",
        NEXT_PUBLIC_SITE_URL: SITE_URL,
        NEXT_PUBLIC_APP_URL: "http://app.localhost:3000",
        SHOW_DESIGN: "1",
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_local-dev",
        // Background jobs (the daily account erasure). In CI the key comes from `supabase status`.
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
        CRON_SECRET: process.env.CRON_SECRET ?? TEST_CRON_SECRET,
        PAYSTACK_API_URL: FAKE_PAYSTACK,
        PAYSTACK_SECRET_KEY: TEST_PAYSTACK_SECRET,
      },
    },
  ],
});
