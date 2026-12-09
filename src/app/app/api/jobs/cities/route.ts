import { runCityJob, type CityPush } from "@/lib/cities/job";
import { jobAllowed } from "@/lib/jobs/secret";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Every 5 minutes: after a city opens, sends one push to each person who was waiting there (in batches;
 * each claimed before it is sent, so overlapping runs never send twice). Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });
  try {
    const result = await runCityJob({
      due: async () => {
        const { data, error } = await admin.rpc("city_pushes_due", { p_limit: 200 });
        if (error) throw new Error(`city_pushes_due: ${error.code}`);
        return ((data ?? []) as Record<string, unknown>[]).map((r): CityPush => ({
          cityId: String(r.city_id),
          cityName: String(r.city_name),
          userId: String(r.user_id),
          typedOnly: r.typed_only === true,
        }));
      },
      send: (userId, payload) => notify(userId, "city_open", payload),
      markSent: async (cityId, userId) => {
        const { data, error } = await admin.rpc("mark_city_push_sent", {
          p_city: cityId,
          p_user: userId,
        });
        if (error) throw new Error(`mark_city_push_sent: ${error.code}`);
        return data === true;
      },
    });
    return Response.json(result);
  } catch (e) {
    console.error(`city job: ${(e as Error).message}`);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
