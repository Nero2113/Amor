import { redirect } from "next/navigation";
import { loadOnboarding } from "@/lib/onboarding/data";
import { missingParts } from "@/lib/onboarding/steps";
import type { createServerClient } from "@/lib/supabase/server";
import { loadVoice } from "@/lib/voice/data";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** For Edit profile pages: the signed-in member, sent to finish sign-up first if they haven't. */
export async function loadEditor() {
  const o = await loadOnboarding();
  if (o.position !== "done") redirect(`/onboarding/${o.position}`);
  return o;
}

/** Which skippable parts of the member's profile are still empty (for "Finish your profile"). */
export async function loadMissingParts(supabase: Client, uid: string) {
  const rows = (table: "prompt_answers" | "profile_tastes" | "values_answers") =>
    supabase.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", uid);
  const [prompts, loves, values, voice] = await Promise.all([
    rows("prompt_answers"),
    rows("profile_tastes").eq("kind", "love"),
    rows("values_answers"),
    loadVoice(supabase, uid),
  ]);
  return missingParts({
    prompts: prompts.count ?? 0,
    loves: loves.count ?? 0,
    values: values.count ?? 0,
    voice: !!voice,
  });
}
