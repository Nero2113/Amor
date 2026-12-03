"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { REASONS, type ReportState } from "./reasons";

const S = app.safety;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in");
  return supabase;
}

/** Copy reported voice notes into the private reports bucket, so evidence outlives the chat. */
async function keepVoiceCopies(reportId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  const { data: rows } = await admin
    .from("report_context")
    .select("position, voice_source")
    .eq("report_id", reportId)
    .not("voice_source", "is", null);
  for (const r of rows ?? []) {
    const src = r.voice_source as string;
    const { data: file } = await admin.storage.from("chat-voice").download(src);
    if (!file) continue;
    const copy = `${reportId}/${r.position}.${src.split(".").pop()}`;
    const up = await admin.storage.from("reports").upload(copy, file, { contentType: file.type });
    if (!up.error)
      await admin
        .from("report_context")
        .update({ voice_copy_path: copy })
        .eq("report_id", reportId)
        .eq("position", r.position);
  }
}

/** Tell staff about an urgent report (threats, under 18) straight away. */
async function alertStaff(reportId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  // Moderators and admins only (venue admins don't handle reports).
  const { data: staff, error } = await admin.rpc("staff_to_alert");
  if (error) return;
  await Promise.all(
    ((staff ?? []) as { user_id: string }[]).map((s) =>
      notify(s.user_id as string, "urgent_report", {
        title: app.push.urgent.title,
        body: app.push.urgent.body,
        url: `/moderation/reports/${reportId}`,
      }),
    ),
  );
}

export async function reportAction(_prev: ReportState, form: FormData): Promise<ReportState> {
  const target = String(form.get("target") ?? "");
  const reason = String(form.get("reason") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const alsoBlock = form.get("alsoBlock") === "on";
  if (!UUID.test(target)) return { error: S.failed };
  if (!(REASONS as readonly string[]).includes(reason)) return { error: S.needReason };
  if (note.length > 500) return { error: S.failed };
  const supabase = await member();
  const { data: id, error } = await supabase.rpc("report_user", {
    target,
    reason,
    note: note || null,
    message_id: null,
    also_block: alsoBlock,
  });
  if (error) {
    if (error.code === "P0001") return { error: S.tooMany };
    console.error(`safety: report not saved (${error.code})`);
    return { error: S.failed };
  }
  const urgent = reason === "underage" || reason === "danger";
  // A repeat report about the same person adds nothing (id null): no copies, no new alert.
  if (id) {
    await keepVoiceCopies(id as string).catch((e) =>
      console.error(`safety: voice copy (${(e as Error).message})`),
    );
    if (urgent) await alertStaff(id as string).catch(() => {});
  }
  return { sent: urgent ? "urgent" : "normal", blocked: alsoBlock };
}

export async function blockAction(target: string): Promise<{ ok: boolean }> {
  if (!UUID.test(target)) return { ok: false };
  const supabase = await member();
  const { error } = await supabase.rpc("block_user", { target });
  if (error) console.error(`safety: block failed (${error.code})`);
  return { ok: !error };
}

export async function unblockAction(target: string): Promise<{ ok: boolean }> {
  if (!UUID.test(target)) return { ok: false };
  const supabase = await member();
  const { error } = await supabase.rpc("unblock_user", { target });
  return { ok: !error };
}
