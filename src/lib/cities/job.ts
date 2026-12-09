import app from "@/content/app.json";
import type { NotifyPayload } from "@/lib/push/core";

export type CityPush = { cityId: string; cityName: string; userId: string; typedOnly: boolean };
export type CityJobDeps = {
  due: () => Promise<CityPush[]>;
  send: (userId: string, payload: NotifyPayload) => Promise<void>;
  markSent: (cityId: string, userId: string) => Promise<void>;
};

const C = app.push.cityOpen;

/** Every few minutes after a city opens: one push to each person waiting there. A push is marked sent only
 *  after it went out, so a failure is retried on the next run and nobody gets it twice. */
export async function runCityJob(d: CityJobDeps): Promise<{ sent: number; failed: number }> {
  const out = { sent: 0, failed: 0 };
  for (const p of await d.due()) {
    try {
      await d.send(p.userId, {
        title: C.title.replace("{city}", p.cityName),
        body: p.typedOnly ? C.pickArea : C.body,
        url: p.typedOnly ? "/city" : "/discover",
      });
      await d.markSent(p.cityId, p.userId);
      out.sent++;
    } catch (e) {
      console.error(`city job: push to a member in ${p.cityId} failed (${(e as Error).message})`);
      out.failed++;
    }
  }
  return out;
}
