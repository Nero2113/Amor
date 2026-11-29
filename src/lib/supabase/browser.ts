import { createBrowserClient as createClient } from "@supabase/ssr";
import { getEnv } from "@/lib/env";

/** Supabase client for code running in the browser (client components). */
export function createBrowserClient() {
  const env = {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
  return createClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL", env),
    getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", env),
  );
}
