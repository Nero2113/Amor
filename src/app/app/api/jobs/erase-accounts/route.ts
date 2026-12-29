import { jobAllowed } from "@/lib/jobs/secret";
import { createAdminClient } from "@/lib/supabase/admin";
import { purgeExpiredMedia } from "@/lib/studio/storage";

/**
 * Daily job: erase accounts whose 14-day undo window has passed (NDPA right to erasure).
 * Called by the scheduler with `Authorization: Bearer <CRON_SECRET>`. For each account it
 * deletes the member's photo, voice-intro and chat voice-note files through the Storage API, then erases the
 * account in the database (which keeps only a banned person's NIN hash).
 */
const BUCKETS = ["photos", "voice", "event-media"] as const;

export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });

  const { data: due, error } = await admin.rpc("accounts_due_for_erasure");
  if (error) {
    console.error(`erase job: could not list accounts (${error.code})`);
    return Response.json({ error: "could not list accounts" }, { status: 500 });
  }
  // Event posters and trailers: 30 days after the event, or once it's cancelled.
  const media = await purgeExpiredMedia(admin);
  const ids = (due ?? []).map((r: { id: string }) => r.id);
  const failed: string[] = [];
  for (const id of ids) {
    try {
      for (const bucket of BUCKETS) {
        const { data: files, error: listError } = await admin.storage
          .from(bucket)
          .list(id, { limit: 1000 });
        // Before the event-media store exists (it comes with a database update), it holds nothing.
        if (listError && /not found/i.test(listError.message) && bucket === "event-media") continue;
        if (listError) throw new Error(`list ${bucket}: ${listError.message}`);
        if (files?.length) {
          const { error: rmError } = await admin.storage
            .from(bucket)
            .remove(files.map((f) => `${id}/${f.name}`));
          if (rmError) throw new Error(`remove ${bucket}: ${rmError.message}`);
        }
      }
      // Voice notes they sent in chats live under each chat's folder, not theirs.
      const { data: notes, error: notesError } = await admin
        .from("messages")
        .select("voice_path")
        .eq("sender", id)
        .not("voice_path", "is", null);
      if (notesError) throw new Error(`list voice notes: ${notesError.code}`);
      const paths = (notes ?? []).map((n) => n.voice_path as string);
      if (paths.length) {
        const { error: rmNotes } = await admin.storage.from("chat-voice").remove(paths);
        if (rmNotes) throw new Error(`remove voice notes: ${rmNotes.message}`);
      }
      const { error: eraseError } = await admin.rpc("erase_account", { uid: id });
      if (eraseError) throw new Error(`erase: ${eraseError.code}`);
    } catch (e) {
      // Leave this account for tomorrow's run; never log personal data, only the reason.
      console.error(`erase job: one account not erased (${(e as Error).message})`);
      failed.push(id);
    }
  }
  return Response.json({ erased: ids.length - failed.length, failed: failed.length, media });
}
