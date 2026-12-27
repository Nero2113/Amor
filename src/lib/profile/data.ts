import "server-only";
import { CITY_NAMES, isCityId } from "@/lib/cities/types";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { loadPhotos } from "@/lib/photos/data";
import { loadVoice } from "@/lib/voice/data";
import type { Taste } from "@/lib/tastes/data";
import { loadPublicTraits } from "@/lib/traits/data";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/**
 * A member's scrapbook (name, age, area, every photo, prompts, loves and can't-stands), read as the viewer: row security
 * decides who is visible, and only the age (never the birthday) is shared. Null if not visible.
 */
export async function loadScrapbook(
  supabase: Client,
  uid: string,
): Promise<ScrapbookProfile | null> {
  const { data: p, error } = await supabase
    .from("profiles")
    .select("first_name, city_id, verification_status, areas(name)")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw new Error(`profile: could not read (${error.code})`);
  if (!p) return null;
  const [
    { data: age },
    { data: answers },
    photos,
    voice,
    { data: picks },
    aboutMe,
    { data: bothAt },
  ] = await Promise.all([
    supabase.rpc("person_age", { pid: uid }),
    supabase
      .from("prompt_answers")
      .select("position, answer, prompts(text)")
      .eq("user_id", uid)
      .order("position"),
    loadPhotos(supabase, uid),
    loadVoice(supabase, uid),
    supabase
      .from("profile_tastes")
      .select("kind, tastes(id, label, emoji, side, position, official)")
      .eq("user_id", uid),
    loadPublicTraits(supabase, uid),
    // "You were both at…": null for your own profile and for anyone you didn't meet at an event.
    supabase.rpc("both_at", { p_other: uid }),
  ]);
  type Pick = { kind: string; tastes: (Taste & { position: number }) | null };
  const sorted = ((picks ?? []) as unknown as Pick[])
    .filter((x) => x.tastes)
    .sort((a, b) => a.tastes!.position - b.tastes!.position);
  const of = (kind: string): Taste[] =>
    sorted
      .filter((x) => x.kind === kind)
      .map(({ tastes: t }) => ({
        id: t!.id,
        label: t!.label,
        emoji: t!.emoji,
        side: t!.side,
        official: t!.official,
      }));
  const area = (p.areas as unknown as { name: string } | null)?.name;
  return {
    name: p.first_name,
    age: typeof age === "number" ? age : undefined,
    area: area ? `${area}, ${isCityId(p.city_id) ? CITY_NAMES[p.city_id] : "Lagos"}` : undefined,
    verified: p.verification_status === "verified",
    photos: photos.map((ph) => ({
      src: ph.url,
      kind: ph.kind,
      width: ph.width,
      height: ph.height,
      crop: ph.crop,
    })),
    voiceIntroSeconds: voice?.durationS,
    voiceUrl: voice?.url,
    ...(aboutMe ? { aboutMe } : {}),
    ...(typeof bothAt === "string" ? { bothAt } : {}),
    loves: of("love"),
    hates: of("hate"),
    prompts: (answers ?? []).map((a) => ({
      question: (a.prompts as unknown as { text: string } | null)?.text ?? "",
      answer: a.answer as string,
    })),
  };
}
