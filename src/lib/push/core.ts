/**
 * Web push, independent of where data lives (so it can be tested with stand-ins). `notify`
 * checks the member's notification settings, logs what was sent, sends to each of their
 * devices, and forgets devices the push service says are gone.
 */
export type NotifyKind =
  | "match"
  | "organiser_decision"
  | "event_media"
  | "pay_request"
  | "organiser_event"
  | "message"
  | "expiry"
  | "urgent_report"
  | "date"
  | "date_checkin"
  | "date_night"
  | "mixer_ticket"
  | "mixer_offer"
  | "mixer_offer_reminder"
  | "mixer_sit"
  | "mixer_sit_yes"
  | "mixer_changed"
  | "mixer_cancelled"
  | "mixer_day"
  | "plus_started"
  | "plus_renewed"
  | "plus_failed"
  | "plus_lapsed"
  | "plus_heads_up"
  | "plus_reminder"
  | "city_open"
  | "city_move";
export type NotifyPref =
  "matches" | "messages" | "expiry_warnings" | "dates" | "date_night" | "mixers" | "plus";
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
  // A ticket, a change to the date or venue, and a cancellation (with its refund) always go out.
  mixer_ticket: null,
  mixer_changed: null,
  mixer_cancelled: null,
  mixer_offer: "mixers",
  mixer_offer_reminder: "mixers",
  mixer_sit: "mixers",
  mixer_sit_yes: "mixers",
  mixer_day: "mixers",
  // Money: started, renewed, failed, lapsed and the heads-up before a card renewal always go out.
  plus_started: null,
  plus_renewed: null,
  plus_failed: null,
  plus_lapsed: null,
  plus_heads_up: null,
  plus_reminder: "plus",
  // One-off service messages: a city opening, and the answer to a move request.
  city_open: null,
  city_move: null,
  // Organisers: the answer to their application, and to their event poster or trailer.
  organiser_decision: null,
  event_media: null,
  // Someone asked you, in your chat, to pay for their ticket: like a message.
  pay_request: "messages",
  // An organiser you follow published a new event: the "Mixers and events" switch.
  organiser_event: "mixers",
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
