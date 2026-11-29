import "server-only";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export type VoiceIntro = { url: string; durationS: number };

/** A member's voice intro with a private link that works for an hour, or null. */
export async function loadVoice(supabase: Client, uid: string): Promise<VoiceIntro | null> {
  const { data, error } = await supabase
    .from("voice_intros")
    .select("storage_path, duration_s")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw new Error(`voice: could not read (${error.code})`);
  if (!data) return null;
  const { data: link, error: linkError } = await supabase.storage
    .from("voice")
    .createSignedUrl(data.storage_path, 60 * 60);
  if (linkError || !link) throw new Error(`voice: could not make a link (${linkError?.message})`);
  return { url: link.signedUrl, durationS: Number(data.duration_s) };
}
