import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createServerClient } from "@/lib/supabase/server";
import type { AppealItem, ContextLine, QueueItem, ReportDetail } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Is the signed-in person staff? (The pages show not-found otherwise.) */
export async function isStaff(supabase: Client): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return false;
  const { data: yes } = await supabase.rpc("i_am_staff");
  return yes === true;
}

export async function loadQueue(supabase: Client): Promise<QueueItem[]> {
  const { data, error } = await supabase.rpc("mod_queue");
  if (error) throw new Error(`moderation: queue (${error.code})`);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    reportId: r.report_id as string,
    reportedName: r.reported_name as string,
    reason: r.reason as string,
    urgent: r.urgent as boolean,
    createdAt: r.created_at as string,
    dueAt: r.due_at as string,
    overdue: r.overdue as boolean,
    earlierReports: r.earlier_reports as number,
  }));
}

/** One report for a moderator (null: not allowed to handle it, or gone). */
export async function loadReport(
  supabase: Client,
  id: string,
): Promise<{ report: ReportDetail } | { conflict: true } | null> {
  const { data, error } = await supabase.rpc("mod_report", { p_report: id });
  if (error) {
    if (error.code === "P0003") return { conflict: true };
    if (error.code === "P0002" || error.code === "22P02") return null;
    throw new Error(`moderation: report (${error.code})`);
  }
  const d = data as {
    report: Record<string, unknown>;
    reported: { id: string; name: string; status: string } | null;
    context: Record<string, unknown>[];
    date?: {
      spot_name: string;
      spot_address: string | null;
      status: string;
      starts_at: string | null;
      ends_at: string | null;
    } | null;
    history: { action: string; days?: number; reason: string; at: string }[];
  };
  const paths = d.context.flatMap((c) => (c.voice_copy_path ? [c.voice_copy_path as string] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    // Reported voice copies are signed by the server, after mod_report allowed this moderator.
    const admin = createAdminClient();
    const { data: signed } = admin
      ? await admin.storage.from("reports").createSignedUrls(paths, 60 * 60)
      : { data: [] };
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  const context: ContextLine[] = d.context.map((c) => ({
    position: c.position as number,
    sender: c.sender_label as "reporter" | "reported",
    kind: c.kind as "text" | "voice",
    ...(c.body ? { body: c.body as string } : {}),
    ...(c.voice_copy_path && links.get(c.voice_copy_path as string)
      ? { voiceUrl: links.get(c.voice_copy_path as string) }
      : {}),
    ...(c.voice_seconds ? { seconds: c.voice_seconds as number } : {}),
    flags: (c.flags as string[]) ?? [],
    sentAt: c.sent_at as string,
  }));
  return {
    report: {
      id: d.report.id as string,
      reason: d.report.reason as string,
      urgent: d.report.urgent as boolean,
      ...(d.report.note ? { note: d.report.note as string } : {}),
      createdAt: d.report.created_at as string,
      status: d.report.status as string,
      reported: d.reported,
      context,
      date: d.date
        ? {
            spotName: d.date.spot_name,
            spotAddress: d.date.spot_address,
            status: d.date.status,
            startsAt: d.date.starts_at,
            endsAt: d.date.ends_at,
          }
        : null,
      history: d.history,
    },
  };
}

export async function loadAppeals(supabase: Client): Promise<AppealItem[]> {
  const { data, error } = await supabase.rpc("mod_appeals");
  if (error) throw new Error(`moderation: appeals (${error.code})`);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    appealId: r.appeal_id as string,
    memberName: r.member_name as string,
    body: r.body as string,
    banReason: r.ban_reason as string,
    mine: r.mine as boolean,
    createdAt: r.created_at as string,
  }));
}

export type Standing = {
  banned: boolean;
  suspendedUntil: string | null;
  warning: string | null;
  canAppeal: boolean;
  appealed: boolean;
};
export async function loadStanding(supabase: Client): Promise<Standing | null> {
  const { data, error } = await supabase.rpc("my_moderation_state");
  if (error || !data) return null;
  const s = data as Record<string, unknown>;
  return {
    banned: s.banned === true,
    suspendedUntil: (s.suspended_until as string | null) ?? null,
    warning: (s.warning as string | null) ?? null,
    canAppeal: s.can_appeal === true,
    appealed: s.appealed === true,
  };
}
