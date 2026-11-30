import "server-only";
import type { Crop } from "@/lib/photos/crop";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export type MatchPhoto = { url: string; width: number; height: number; crop: Crop };
export type Match = {
  matchId: string;
  person: { id: string; name: string; age: number; photo?: MatchPhoto };
  createdAt: string;
  /** Until someone writes: when the match ends (the 72-hour rule). */
  expiresAt?: string | null;
};

type Row = {
  match_id: string;
  other_id: string;
  first_name: string;
  age: number;
  created_at: string;
  main_photo_path: string | null;
  photo_width: number | null;
  photo_height: number | null;
  crop_x: number | null;
  crop_y: number | null;
  crop_zoom: number | null;
};

/** The member's matches, newest first, with 1-hour links to each person's main photo. */
export async function loadMatches(supabase: Client): Promise<Match[]> {
  const [{ data, error }, { data: chats }] = await Promise.all([
    supabase.rpc("my_matches"),
    supabase.rpc("my_chats"),
  ]);
  if (error) throw new Error(`matches: could not load (${error.code})`);
  const rows = (data ?? []) as Row[];
  const expiry = new Map(
    ((chats ?? []) as { match_id: string; expires_at: string | null }[]).map((c) => [
      c.match_id,
      c.expires_at,
    ]),
  );
  const paths = rows.flatMap((r) => (r.main_photo_path ? [r.main_photo_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("photos").createSignedUrls(paths, 60 * 60);
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  return rows.map((r) => {
    const url = r.main_photo_path ? links.get(r.main_photo_path) : undefined;
    return {
      matchId: r.match_id,
      createdAt: r.created_at,
      expiresAt: expiry.get(r.match_id) ?? null,
      person: {
        id: r.other_id,
        name: r.first_name,
        age: r.age,
        ...(url
          ? {
              photo: {
                url,
                width: r.photo_width ?? 1600,
                height: r.photo_height ?? 2000,
                crop: {
                  x: Number(r.crop_x ?? 0.5),
                  y: Number(r.crop_y ?? 0.35),
                  zoom: Number(r.crop_zoom ?? 1),
                },
              },
            }
          : {}),
      },
    };
  });
}

/** Matches whose moment the member hasn't seen yet (the other person liked back meanwhile). */
export async function loadUnseenMatchIds(supabase: Client): Promise<string[]> {
  const { data, error } = await supabase.rpc("unseen_matches");
  if (error) throw new Error(`matches: could not load unseen (${error.code})`);
  return ((data ?? []) as { match_id: string }[]).map((r) => r.match_id);
}
