import { describe, expect, it } from "vitest";
import { getEnv, missingEnv, REQUIRED_ENV } from "@/lib/env";

const full = {
  SITE_HOST: "amor.example",
  APP_HOST: "app.amor.example",
  NEXT_PUBLIC_SITE_URL: "https://amor.example",
  NEXT_PUBLIC_APP_URL: "https://app.amor.example",
};

describe("required environment variables", () => {
  it("lists the host and URL settings", () => {
    expect(REQUIRED_ENV).toEqual([
      "SITE_HOST",
      "APP_HOST",
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_APP_URL",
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
