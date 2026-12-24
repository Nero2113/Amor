import "server-only";
import type { Crop } from "@/lib/photos/crop";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export type SentLike = {
  id: string;
  name: string;
  age: number;
  area?: string;
  note?: string;
  superLike: boolean;
  photo?: { url: string; width: number; height: number; crop: Crop };
};
type Row = {
  id: string;
  first_name: string;
  age: number;
  area_name: string | null;
  note: string | null;
  super_liked: boolean;
  main_photo_path: string | null;
  photo_width: number | null;
  photo_height: number | null;
  crop_x: number | null;
  crop_y: number | null;
  crop_zoom: number | null;
};

/** People you've liked who haven't matched with you yet, newest first, with 1-hour photo links. */
export async function loadSentLikes(supabase: Client): Promise<SentLike[]> {
  const { data, error } = await supabase.rpc("my_sent_likes");
  if (error) throw new Error(`sent likes: ${error.code}`);
  const rows = (data ?? []) as Row[];
  const paths = rows.flatMap((r) => (r.main_photo_path ? [r.main_photo_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("photos").createSignedUrls(paths, 60 * 60);
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  return rows.map((r) => {
    const url = r.main_photo_path ? links.get(r.main_photo_path) : undefined;
    return {
      id: r.id,
      name: r.first_name,
      age: r.age,
      ...(r.area_name ? { area: r.area_name } : {}),
      ...(r.note ? { note: r.note } : {}),
      superLike: r.super_liked,
      ...(url
        ? {
            photo: {
              url,
              width: r.photo_width ?? 1600,
              height: r.photo_height ?? 2000,
              crop: {
                x: Number(r.crop_x ?? 0.5),
                y: Number(r.crop_y ?? 0.5),
                zoom: Number(r.crop_zoom ?? 1),
              },
            },
          }
        : {}),
    };
  });
}
