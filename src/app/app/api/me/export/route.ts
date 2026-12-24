import { exportFilename, withOrganiserData } from "@/lib/settings/export";
import { createServerClient } from "@/lib/supabase/server";

/** Settings → Download my data: everything Amor holds about the signed-in member, as a JSON file (NDPA). */
export async function GET() {
  const supabase = await createServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return Response.json({ error: "sign in first" }, { status: 401 });
  const { data, error } = await supabase.rpc("my_data_export");
  if (error) {
    console.error(`export: failed (${error.code})`);
    return Response.json({ error: "failed" }, { status: 500 });
  }
  // Organisers: their events and media checks (each call fails harmlessly for everyone else).
  const [events, media] = await Promise.all([
    supabase.rpc("organiser_events"),
    supabase.rpc("organiser_media"),
  ]);
  const all = withOrganiserData(
    (data ?? {}) as Record<string, unknown>,
    events.error ? null : (events.data as unknown[]),
    media.error || !media.data?.length ? null : (media.data as Record<string, unknown>[]),
  );
  return new Response(JSON.stringify(all, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date())}"`,
      "cache-control": "no-store",
    },
  });
}
