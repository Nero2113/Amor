import { parseCheckin } from "@/lib/dates/checkin";
import { createServerClient } from "@/lib/supabase/server";

/**
 * "Home safe?": save safe or help for the signed-in member. JSON only: a cross-site form can't send
 * application/json without the browser asking first, so other sites can't answer for someone.
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "json only" }, { status: 415 });
  }
  const body = parseCheckin(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "bad request" }, { status: 400 });
  const supabase = await createServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return Response.json({ error: "sign in first" }, { status: 401 });
  const { error } = await supabase.rpc("answer_checkin", {
    p_plan: body.planId,
    p_answer: body.answer,
  });
  if (error) {
    console.error(`dates: check-in not saved (${error.code})`);
    return Response.json({ error: "not saved" }, { status: 500 });
  }
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
