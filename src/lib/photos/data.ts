import "server-only";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export type MemberPhoto = { id: string; position: number; url: string };

/** How long a photo link works. Links are made fresh on every page load. */
const LINK_SECONDS = 60 * 60;
export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;

/** A member's photos in order, each with a short-lived private link. Read as the caller. */
export async function loadPhotos(supabase: Client, uid: string): Promise<MemberPhoto[]> {
  const { data, error } = await supabase
    .from("photos")
    .select("id, position, storage_path")
    .eq("user_id", uid)
    .order("position");
  if (error) throw new Error(`photos: could not read (${error.code})`);
  if (!data.length) return [];
  const { data: links, error: linkError } = await supabase.storage.from("photos").createSignedUrls(
    data.map((p) => p.storage_path),
    LINK_SECONDS,
  );
  if (linkError) throw new Error(`photos: could not make links (${linkError.message})`);
  return data.flatMap((p, i) =>
    links[i]?.signedUrl ? [{ id: p.id, position: p.position, url: links[i].signedUrl }] : [],
  );
}
