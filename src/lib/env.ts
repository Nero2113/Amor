/**
 * Required settings. In production a missing value is an error, never a silent
 * fallback to localhost (which would break the live app and links). Outside
 * production, local defaults keep `pnpm dev` working without a .env file.
 */
export const REQUIRED_ENV = [
  "SITE_HOST",
  "APP_HOST",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
] as const;
export type RequiredEnv = (typeof REQUIRED_ENV)[number];
type Env = Record<string, string | undefined>;

const LOCAL_DEFAULTS: Record<RequiredEnv, string> = {
  SITE_HOST: "localhost:3000",
  APP_HOST: "app.localhost:3000",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_APP_URL: "http://app.localhost:3000",
  // Local Supabase (`supabase start`); the publishable key is public by design.
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local-dev",
};

const isSet = (v: string | undefined) => typeof v === "string" && v.trim() !== "";

/** The required settings that are missing or empty. */
export function missingEnv(env: Env): RequiredEnv[] {
  return REQUIRED_ENV.filter((name) => !isSet(env[name]));
}

/**
 * A required setting's value. Throws in production if it's missing.
 * Pass `env` explicitly for NEXT_PUBLIC_* values in browser code, e.g.
 * getEnv("NEXT_PUBLIC_APP_URL", { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL }),
 * because Next only inlines literal process.env.NEXT_PUBLIC_* references.
 */
export function getEnv(name: RequiredEnv, env: Env = process.env): string {
  const value = env[name];
  if (isSet(value)) return value!.trim();
  if (env.NODE_ENV === "production") {
    throw new Error(
      `Missing required environment variable ${name}. Set it in the hosting provider's settings.`,
    );
  }
  return LOCAL_DEFAULTS[name];
}

/** Paystack's address and secret key (server only). The key must be set in production; elsewhere a
 *  placeholder lets the cloud dev session's network proxy add the real test key to outgoing calls.
 *  Webhook signatures need the real key inside the app, so they only verify where it is set. */
export function paystackSettings(env: Env = process.env): { apiUrl: string; secret: string } {
  const secret = env.PAYSTACK_SECRET_KEY?.trim() ?? "";
  if (!secret && env.NODE_ENV === "production") {
    throw new Error(
      "Missing PAYSTACK_SECRET_KEY. Set it in the hosting provider's settings (never in the code).",
    );
  }
  const apiUrl = env.PAYSTACK_API_URL?.trim() || "https://api.paystack.co";
  // With a live key (real money) only the real Paystack may confirm payments; a test key can't move money,
  // so browser tests may point it at the stand-in Paystack.
  if (secret.startsWith("sk_live_") && apiUrl !== "https://api.paystack.co") {
    throw new Error(
      "PAYSTACK_API_URL must be https://api.paystack.co in production (or left unset).",
    );
  }
  return {
    apiUrl,
    secret: secret || "proxy-injected",
  };
}
