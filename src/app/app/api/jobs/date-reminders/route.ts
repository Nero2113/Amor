import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { jobAllowed } from "@/lib/jobs/secret";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

type Due = {
  plan_id: string;
  user_id: string;
  other_name: string;
  spot_name: string;
  starts_at: string;
  ends_at: string;
};

/**
 * Every 15 minutes: date plans. Lapses proposals whose times have passed, deletes old plans, sends
 * the morning reminder (09:00 Lagos on the day) and "Home safe?" at the end time. Each push is
 * marked before it's sent, so a run that crashes never sends one twice. "Home safe?" ignores the
 * notification switches. Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });

  const { data: lapsed, error } = await admin.rpc("lapse_date_plans");
  if (error) {
    console.error(`date job: could not lapse plans (${error.code})`);
    return Response.json({ error: "could not lapse" }, { status: 500 });
  }
  await admin.rpc("cleanup_date_plans");
  const P = app.push;
  const fill = (s: string, r: Due) =>
    s
      .replace("{name}", r.other_name)
      .replace("{spot}", r.spot_name)
      .replace("{time}", lagosLabel(r.starts_at));
  const counts = { reminder: 0, checkin: 0 };
  for (const kind of ["reminder", "checkin"] as const) {
    const { data: due, error: dueError } = await admin.rpc("dates_due", { p_kind: kind });
    if (dueError) {
      console.error(`date job: could not list ${kind} (${dueError.code})`);
      continue;
    }
    for (const r of (due ?? []) as Due[]) {
      try {
        const { data: first } = await admin.rpc("mark_date_push", {
          p_plan: r.plan_id,
          p_user: r.user_id,
          p_kind: kind,
        });
        if (!first) continue;
        const copy = kind === "reminder" ? P.dateReminder : P.dateCheckin;
        await notify(r.user_id, kind === "reminder" ? "date" : "date_checkin", {
          title: fill(copy.title, r),
          body: fill(copy.body, r),
          url: "/chats",
        });
        counts[kind]++;
      } catch (e) {
        console.error(`date job: one ${kind} not sent (${(e as Error).message})`);
      }
    }
  }
  return Response.json({ lapsed, reminded: counts.reminder, checked: counts.checkin });
}
