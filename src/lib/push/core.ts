/**
 * Web push, independent of where data lives (so it can be tested with stand-ins). `notify`
 * checks the member's notification settings, logs what was sent, sends to each of their
 * devices, and forgets devices the push service says are gone.
 */
export type NotifyKind =
  "match" | "message" | "expiry" | "urgent_report" | "date" | "date_checkin" | "date_night";
export type NotifyPref = "matches" | "messages" | "expiry_warnings" | "dates" | "date_night";
export type NotifyPayload = { title: string; body: string; url: string };
export type Subscription = { endpoint: string; p256dh: string; auth: string };
/** The setting each kind follows (urgent reports for moderators and "Home safe?" always go out). */
export const PREF_FOR: Record<NotifyKind, NotifyPref | null> = {
  match: "matches",
  message: "messages",
  expiry: "expiry_warnings",
  urgent_report: null,
  date: "dates",
  date_checkin: null,
  date_night: "date_night",
};

export type PushDeps = {
  allowed: (userId: string, pref: NotifyPref) => Promise<boolean>;
  subscriptions: (userId: string) => Promise<Subscription[]>;
  log: (userId: string, kind: NotifyKind, payload: NotifyPayload) => Promise<void>;
  /** Returns the push service's HTTP status. */
  send: (sub: Subscription, payload: NotifyPayload) => Promise<number>;
  remove: (endpoint: string) => Promise<void>;
};

export function createNotifier(deps: PushDeps) {
  return async function notify(userId: string, kind: NotifyKind, payload: NotifyPayload) {
    const pref = PREF_FOR[kind];
    if (pref && !(await deps.allowed(userId, pref))) return;
    await deps.log(userId, kind, payload);
    const subs = await deps.subscriptions(userId);
    await Promise.all(
      subs.map(async (sub) => {
        try {
          const status = await deps.send(sub, payload);
          if (status === 404 || status === 410) await deps.remove(sub.endpoint);
        } catch {
          // one device failing never stops the others
        }
      }),
    );
  };
}
