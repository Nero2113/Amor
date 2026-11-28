import { defineConfig, devices } from "@playwright/test";

const SITE_URL = "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: SITE_URL, trace: "off" },
  projects: [
    {
      name: "mobile-360",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "mobile-390",
      use: {
        ...devices["iPhone 13"],
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
      },
    },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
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
    },
  },
});
