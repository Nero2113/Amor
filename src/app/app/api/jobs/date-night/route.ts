import app from "@/content/app.json";
import { jobAllowed } from "@/lib/jobs/secret";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Fridays at 19:00 Lagos (safe to call more often): "It's date night" to members who use Amor and
 * have the Friday date night switch on, once per Friday (marked before it's sent).
 * Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });
  const { data: due, error } = await admin.rpc("date_night_due");
  if (error) {
    console.error(`date night job: could not list (${error.code})`);
    return Response.json({ error: "could not list" }, { status: 500 });
  }
  let sent = 0;
  for (const r of (due ?? []) as { user_id: string }[]) {
    try {
      const { data: first } = await admin.rpc("mark_date_night", { p_user: r.user_id });
      if (!first) continue;
      await notify(r.user_id, "date_night", { ...app.push.dateNight, url: "/discover" });
      sent++;
    } catch (e) {
      console.error(`date night job: one push not sent (${(e as Error).message})`);
    }
  }
  return Response.json({ sent });
}
