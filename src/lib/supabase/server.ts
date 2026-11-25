import { createServerClient as createClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client for server code (server components, server actions, route handlers).
 * It reads and refreshes the user's login session from cookies.
 */
export async function createServerClient() {
  const cookieStore = await cookies();
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
          } catch {
            // Called from a server component, where cookies are read-only.
            // The proxy refreshes the session instead (added in Phase 2).
          }
        },
      },
    },
  );
}
