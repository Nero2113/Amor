import { createBrowserClient as createClient } from "@supabase/ssr";

/** Supabase client for code running in the browser (client components). */
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
