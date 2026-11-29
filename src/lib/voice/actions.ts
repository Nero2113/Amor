"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { checkVoice, VoiceError } from "./check";
import { loadVoice, type VoiceIntro } from "./data";

export type VoiceState = { voice: VoiceIntro | null; error?: string };
const TRY_AGAIN = "We couldn't save that just now. Try again in a moment.";

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fonboarding%2Fvoice");
  return { supabase, uid };
}

/** Save a recorded voice intro (replacing any earlier one). */
export async function saveVoice(form: FormData): Promise<VoiceState> {
  const { supabase, uid } = await member();
  const fail = async (error: string, log?: string): Promise<VoiceState> => {
    if (log) console.error(`voice: ${log}`);
    return { voice: await loadVoice(supabase, uid), error };
  };
  const file = form.get("voice");
  if (!(file instanceof File)) return fail("Record your voice intro first.");

  const data = Buffer.from(await file.arrayBuffer());
  let clip;
  try {
    clip = checkVoice(data, Number(form.get("durationS")));
  } catch (e) {
    if (e instanceof VoiceError) return fail(e.message);
    throw e;
  }

  // Only the server writes recordings (after checking them), into the member's own folder.
  const admin = createAdminClient();
  if (!admin) return fail(TRY_AGAIN, "upload: SUPABASE_SERVICE_ROLE_KEY is not set");
  const path = `${uid}/${randomUUID()}.${clip.extension}`;
  const up = await admin.storage
    .from("voice")
    .upload(path, data, { contentType: clip.contentType });
  if (up.error) return fail(TRY_AGAIN, `upload ${up.error.message}`);

  const { data: old } = await supabase
    .from("voice_intros")
    .select("storage_path")
    .eq("user_id", uid)
    .maybeSingle();
  const { error } = await supabase.from("voice_intros").upsert({
    user_id: uid,
    storage_path: path,
    duration_s: clip.durationS,
    created_at: new Date().toISOString(),
  });
  if (error) {
    await supabase.storage.from("voice").remove([path]); // don't leave a stray file behind
    return fail(TRY_AGAIN, `record ${error.code}`);
  }
  if (old) {
    const gone = await supabase.storage.from("voice").remove([old.storage_path]);
    if (gone.error) console.error(`voice: old file left behind (${gone.error.message})`);
  }
  return { voice: await loadVoice(supabase, uid) };
}

export async function removeVoice(): Promise<VoiceState> {
  const { supabase, uid } = await member();
  const { data } = await supabase
    .from("voice_intros")
    .delete()
    .eq("user_id", uid)
    .select("storage_path")
    .maybeSingle();
  if (data) {
    const gone = await supabase.storage.from("voice").remove([data.storage_path]);
    if (gone.error) console.error(`voice: file left behind (${gone.error.message})`);
  }
  return { voice: null };
}
