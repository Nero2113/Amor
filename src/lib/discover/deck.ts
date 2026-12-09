import "server-only";
import { safetyFlags, type SafetyFlag } from "@/lib/safety/patterns";
import { tripLabel } from "@/lib/location/trip";
import type { Crop } from "@/lib/photos/crop";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** One card in the Discover deck: only what the card shows, never exact places or birthdays. */
export type DeckCard = {
  id: string;
  name: string;
  age: number;
  /** "Yaba · ~25 min away" (rounded, between neighbourhood centres). */
  place: string;
  verified: boolean;
  /** Set when this person liked you with a note: shown pinned on the card. */
  note: string | null;
  /** Safety tips for that note (money / off-app), worked out when shown so they can't be skipped. */
  noteFlags?: SafetyFlag[];
  photo: { url: string; width: number; height: number; crop: Crop } | null;
  prompt: { question: string; answer: string } | null;
  /** Compatibility % (null: no values answers in common). */
  compat?: number | null;
  /** Up to two areas you agree on (kids, relocation, career, family). */
  why?: string[];
  /** Fits your My Type. */
  yourType?: boolean;
  /** They Super Liked you. */
  superLike?: boolean;
};

type Row = {
  id: string;
  first_name: string;
  age: number;
  area_name: string | null;
  minutes: number | null;
  verified: boolean;
  note: string | null;
  main_photo_path: string | null;
  photo_width: number | null;
  photo_height: number | null;
  crop_x: number | null;
  crop_y: number | null;
  crop_zoom: number | null;
  prompt_question: string | null;
  prompt_answer: string | null;
  compat: number | null;
  why: string[] | null;
  your_type: boolean | null;
  super_liked: boolean | null;
};

/** The next cards for the signed-in member, with private photo links that work for an hour. */
export async function loadDeck(supabase: Client, limit = 20, only?: string): Promise<DeckCard[]> {
  const { data, error } = await supabase.rpc("discover_deck", {
    p_limit: limit,
    ...(only ? { p_only: only } : {}),
  });
  if (error) throw new Error(`discover: could not load the deck (${error.code})`);
  return toCards(supabase, (data ?? []) as Row[]);
}

/** Today's Top Picks (chosen on the first call of the Lagos day, kept until midnight). */
export async function loadTopPicks(supabase: Client): Promise<DeckCard[]> {
  const { data, error } = await supabase.rpc("my_top_picks");
  if (error) throw new Error(`discover: could not load top picks (${error.code})`);
  return toCards(supabase, (data ?? []) as Row[]);
}

/** Amor Plus: everyone who liked you whom your deck would show, newest first (refused without Plus). */
export async function loadLikesYou(supabase: Client): Promise<DeckCard[]> {
  const { data, error } = await supabase.rpc("likes_you");
  if (error) throw new Error(`likes you: ${error.code}`);
  return toCards(supabase, (data ?? []) as Row[]);
}

async function toCards(supabase: Client, rows: Row[]): Promise<DeckCard[]> {
  const paths = rows.flatMap((r) => (r.main_photo_path ? [r.main_photo_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data: signed, error: linkError } = await supabase.storage
      .from("photos")
      .createSignedUrls(paths, 60 * 60);
    if (linkError) throw new Error(`discover: could not make photo links (${linkError.message})`);
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  return rows.map((r) => {
    const url = r.main_photo_path ? links.get(r.main_photo_path) : undefined;
    return {
      id: r.id,
      name: r.first_name,
      age: r.age,
      place: r.area_name ? tripLabel(r.area_name, r.minutes) : "Lagos",
      verified: r.verified,
      note: r.note,
      noteFlags: r.note ? safetyFlags(r.note) : [],
      compat: r.compat,
      why: r.why ?? [],
      yourType: !!r.your_type,
      superLike: !!r.super_liked,
      photo: url
        ? {
            url,
            width: r.photo_width ?? 1600,
            height: r.photo_height ?? 2000,
            crop: {
              x: Number(r.crop_x ?? 0.5),
              y: Number(r.crop_y ?? 0.35),
              zoom: Number(r.crop_zoom ?? 1),
            },
          }
        : null,
      prompt:
        r.prompt_question && r.prompt_answer
          ? { question: r.prompt_question, answer: r.prompt_answer }
          : null,
    };
  });
}
