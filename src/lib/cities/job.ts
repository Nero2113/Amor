import app from "@/content/app.json";
import type { NotifyPayload } from "@/lib/push/core";

export type CityPush = { cityId: string; cityName: string; userId: string; typedOnly: boolean };
export type CityJobDeps = {
  due: () => Promise<CityPush[]>;
  send: (userId: string, payload: NotifyPayload) => Promise<void>;
  /** Claims the push (marks it sent); false when another run already did. */
  markSent: (cityId: string, userId: string) => Promise<boolean>;
};

const C = app.push.cityOpen;

/** Every few minutes after a city opens: one push to each person waiting there. Each push is claimed before
 *  it is sent, so overlapping runs (or a retry after a timeout) never send anyone a second one. */
export async function runCityJob(d: CityJobDeps): Promise<{ sent: number; failed: number }> {
  const out = { sent: 0, failed: 0 };
  for (const p of await d.due()) {
    try {
      if (!(await d.markSent(p.cityId, p.userId))) continue;
      await d.send(p.userId, {
        title: C.title.replace("{city}", p.cityName),
        body: p.typedOnly ? C.pickArea : C.body,
        url: p.typedOnly ? "/city" : "/discover",
      });
      out.sent++;
    } catch (e) {
      console.error(`city job: push to a member in ${p.cityId} failed (${(e as Error).message})`);
      out.failed++;
    }
  }
  return out;
}
