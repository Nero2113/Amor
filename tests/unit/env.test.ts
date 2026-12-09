import { describe, expect, it } from "vitest";
import { getEnv, missingEnv, REQUIRED_ENV } from "@/lib/env";

const full = {
  SITE_HOST: "amor.example",
  APP_HOST: "app.amor.example",
  NEXT_PUBLIC_SITE_URL: "https://amor.example",
  NEXT_PUBLIC_APP_URL: "https://app.amor.example",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
};

describe("required environment variables", () => {
  it("lists the host, URL and Supabase settings", () => {
    expect(REQUIRED_ENV).toEqual([
      "SITE_HOST",
      "APP_HOST",
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_APP_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ]);
  });

  it("reports nothing missing when all are set", () => {
    expect(missingEnv(full)).toEqual([]);
  });

  it("reports unset and empty values as missing", () => {
    expect(missingEnv({ ...full, APP_HOST: undefined, NEXT_PUBLIC_APP_URL: "  " })).toEqual([
      "APP_HOST",
      "NEXT_PUBLIC_APP_URL",
    ]);
  });

  it("never falls back to localhost in production", () => {
    expect(() => getEnv("APP_HOST", { NODE_ENV: "production" })).toThrow(/APP_HOST/);
  });

  it("uses local defaults only outside production", () => {
    expect(getEnv("APP_HOST", { NODE_ENV: "development" })).toBe("app.localhost:3000");
    expect(getEnv("NEXT_PUBLIC_APP_URL", { NODE_ENV: "test" })).toBe("http://app.localhost:3000");
  });

  it("returns the configured value when set", () => {
    expect(getEnv("APP_HOST", { NODE_ENV: "production", ...full })).toBe("app.amor.example");
  });
});

describe("Paystack settings", () => {
  it("production must have the secret key; elsewhere the proxy placeholder is used", async () => {
    const { paystackSettings } = await import("../../src/lib/env");
    expect(() => paystackSettings({ NODE_ENV: "production" })).toThrow(/PAYSTACK_SECRET_KEY/);
    expect(paystackSettings({ NODE_ENV: "development" })).toEqual({
      apiUrl: "https://api.paystack.co",
      secret: "proxy-injected",
    });
    expect(
      paystackSettings({
        PAYSTACK_SECRET_KEY: " sk_test_a ",
        PAYSTACK_API_URL: "http://127.0.0.1:4010",
      }),
    ).toEqual({ apiUrl: "http://127.0.0.1:4010", secret: "sk_test_a" });
  });
});

describe("Paystack's address in production", () => {
  it("is only ever the real Paystack, so a wrong setting can't confirm fake payments", async () => {
    const { paystackSettings } = await import("../../src/lib/env");
    expect(() =>
      paystackSettings({
        NODE_ENV: "production",
        PAYSTACK_SECRET_KEY: "sk_live_x",
        PAYSTACK_API_URL: "http://127.0.0.1:4010",
      }),
    ).toThrow(/PAYSTACK_API_URL/);
    expect(
      paystackSettings({ NODE_ENV: "production", PAYSTACK_SECRET_KEY: "sk_live_x" }).apiUrl,
    ).toBe("https://api.paystack.co");
    // A test key can't move real money, so browser tests may point it at the stand-in Paystack.
    expect(
      paystackSettings({
        NODE_ENV: "production",
        PAYSTACK_SECRET_KEY: "sk_test_x",
        PAYSTACK_API_URL: "http://127.0.0.1:4010",
      }).apiUrl,
    ).toBe("http://127.0.0.1:4010");
  });
});
