import "server-only";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPushEndpoint } from "./endpoint";
import { createNotifier, type NotifyKind, type NotifyPayload, type Subscription } from "./core";

export type { NotifyKind, NotifyPayload } from "./core";

/** VAPID keys from env; without them pushes are only logged (local, tests). */
function vapid() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

async function send(sub: Subscription, payload: NotifyPayload): Promise<number> {
  const keys = vapid();
  if (!keys) return 0;
  try {
    const r = await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { vapidDetails: keys, TTL: 60 * 60 * 12 },
    );
    return r.statusCode;
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status) return status;
    throw e;
  }
}

/** Tell a member something by web push (respecting their settings). Never throws. */
export async function notify(userId: string, kind: NotifyKind, payload: NotifyPayload) {
  const admin = createAdminClient();
  if (!admin) return;
  const run = createNotifier({
    allowed: async (id, pref) => {
      const { data } = await admin
        .from("notification_prefs")
        .select(pref)
        .eq("user_id", id)
        .maybeSingle();
      return data ? (data as Record<string, boolean>)[pref] !== false : true; // no row: all on
    },
    subscriptions: async (id) => {
      const { data } = await admin
        .from("push_subscriptions")
        .select("endpoint, p256dh, auth")
        .eq("user_id", id);
      return (data ?? []) as Subscription[];
    },
    log: async (id, k, p) => {
      await admin.from("push_log").insert({ user_id: id, kind: k, payload: p });
    },
    send: (sub, p) => (isPushEndpoint(sub.endpoint) ? send(sub, p) : Promise.resolve(0)),
    remove: async (endpoint) => {
      await admin.from("push_subscriptions").delete().eq("endpoint", endpoint);
    },
  });
  try {
    await run(userId, kind, payload);
  } catch (e) {
    console.error(`push: not sent (${(e as Error).message})`);
  }
}
