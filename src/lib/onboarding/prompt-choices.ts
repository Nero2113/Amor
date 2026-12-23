import type { createServerClient } from "@/lib/supabase/server";
import { offeredPrompts } from "./prompts";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** The prompts a member can pick from, and their three saved notes (onboarding and Edit profile). */
export async function loadPromptChoices(supabase: Client, uid: string, cityId?: string | null) {
  const [prompts, answers] = await Promise.all([
    supabase
      .from("prompts")
      .select("id, text, active, city_scope, owner")
      .or(`owner.is.null,owner.eq.${uid}`)
      .order("id"),
    supabase
      .from("prompt_answers")
      .select("position, prompt_id, answer")
      .eq("user_id", uid)
      .order("position"),
  ]);
  if (prompts.error) throw new Error(`prompts: could not read prompts (${prompts.error.code})`);
  const offered = offeredPrompts(
    prompts.data ?? [],
    (answers.data ?? []).map((a) => a.prompt_id),
    cityId,
  );
  // Their own question comes back as their question, not as a pick from the list.
  const own = new Map((prompts.data ?? []).filter((p) => p.owner).map((p) => [p.id, p.text]));
  const initial = (answers.data ?? []).map((a) =>
    own.has(a.prompt_id) ? { ...a, own_question: own.get(a.prompt_id)! } : a,
  );
  return { offered, initial };
}
