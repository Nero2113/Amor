import "server-only";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { ageOn } from "@/lib/onboarding/validate";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** A member's own scrapbook (name, age, area, prompts), read as them. Null if no profile yet. */
export async function loadScrapbook(
  supabase: Client,
  uid: string,
): Promise<ScrapbookProfile | null> {
  const { data: p, error } = await supabase
    .from("profiles")
    .select("first_name, dob, city_id, verification_status, areas(name)")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw new Error(`profile: could not read (${error.code})`);
  if (!p) return null;
  const { data: answers } = await supabase
    .from("prompt_answers")
    .select("position, answer, prompts(text)")
    .eq("user_id", uid)
    .order("position");
  const area = (p.areas as unknown as { name: string } | null)?.name;
  return {
    name: p.first_name,
    age: ageOn(new Date(`${p.dob}T00:00:00Z`), new Date()),
    area: area ? `${area}, Lagos` : undefined,
    verified: p.verification_status === "verified",
    prompts: (answers ?? []).map((a) => ({
      question: (a.prompts as unknown as { text: string } | null)?.text ?? "",
      answer: a.answer as string,
    })),
  };
}
