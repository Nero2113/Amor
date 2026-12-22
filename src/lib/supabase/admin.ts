import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";

/**
 * Supabase with the service key: bypasses row security. For background jobs and narrow server-only
 * checks (banned emails, the wrong-code count) that call one fixed database function each; never
 * for reading or writing members' data on a request's say-so. Null when the key isn't configured.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(getEnv("NEXT_PUBLIC_SUPABASE_URL"), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
