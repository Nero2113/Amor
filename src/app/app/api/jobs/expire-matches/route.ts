import app from "@/content/app.json";
import { jobAllowed } from "@/lib/jobs/secret";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Every 15 minutes: the 72-hour rule. Marks quiet matches as expired (reads already hide them
 * at 72 hours, so a late run never shows a dead match) and sends the one "12 hours left"
 * warning to each person in a quiet match. Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });

  const { data: expired, error } = await admin.rpc("expire_matches");
  if (error) {
    console.error(`expiry job: could not expire (${error.code})`);
    return Response.json({ error: "could not expire" }, { status: 500 });
  }
  const { data: due, error: dueError } = await admin.rpc("matches_needing_warning");
  if (dueError) {
    console.error(`expiry job: could not list warnings (${dueError.code})`);
    return Response.json({ error: "could not list warnings" }, { status: 500 });
  }
  const W = app.push.expiry;
  let warned = 0;
  for (const r of (due ?? []) as { match_id: string; user_id: string; other_name: string }[]) {
    try {
      await notify(r.user_id, "expiry", {
        title: W.title,
        body: W.body.replace("{name}", r.other_name),
        url: `/chats/${r.match_id}`,
      });
      await admin.rpc("mark_warned", { p_match: r.match_id, p_user: r.user_id });
      warned++;
    } catch (e) {
      console.error(`expiry job: one warning not sent (${(e as Error).message})`);
    }
  }
  return Response.json({ expired: expired as number, warned });
}
