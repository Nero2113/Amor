import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { Crop } from "./crop";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export type MemberPhoto = {
  id: string;
  position: number;
  /** A photo, or a short clip (frames 2-6 only). */
  kind: "photo" | "video";
  url: string;
  width: number;
  height: number;
  crop: Crop;
};

/** How long a photo link works. Links are made fresh on every page load. */
const LINK_SECONDS = 60 * 60;
export { MAX_PHOTOS, MIN_PHOTOS } from "./limits";

/** A member's photos in order, each with a short-lived private link. Read as the caller. */
export async function loadPhotos(supabase: Client, uid: string): Promise<MemberPhoto[]> {
  const { data, error } = await supabase
    .from("photos")
    .select("id, position, kind, storage_path, width, height, crop_x, crop_y, crop_zoom")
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
    links[i]?.signedUrl
      ? [
          {
            id: p.id,
            position: p.position,
            kind: p.kind === "video" ? ("video" as const) : ("photo" as const),
            url: links[i].signedUrl,
            width: p.width ?? 1600,
            height: p.height ?? 2000,
            crop: { x: Number(p.crop_x), y: Number(p.crop_y), zoom: Number(p.crop_zoom) },
          },
        ]
      : [],
  );
}
