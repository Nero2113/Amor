import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
export const BUCKET = "event-media";

/** 1-hour links to private event media (posters and trailers). */
export async function mediaUrls(admin: Admin, paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) {
    console.error(`studio: could not sign media links (${error.message})`);
    return {};
  }
  const urls: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
  return urls;
}

/** Forget media of cancelled events and of events that ended over 30 days ago, and delete the files. */
export async function purgeExpiredMedia(admin: Admin): Promise<number> {
  const { data, error } = await admin.rpc("expired_event_media");
  if (error) {
    console.error(`studio: could not list expired media (${error.code})`);
    return 0;
  }
  const paths = ((data ?? []) as string[]).filter(Boolean);
  if (paths.length) {
    const gone = await admin.storage.from(BUCKET).remove(paths);
    if (gone.error) console.error(`studio: expired media left behind (${gone.error.message})`);
  }
  return paths.length;
}
