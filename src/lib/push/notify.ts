import "server-only";

export type NotifyKind = "match" | "message" | "expiry" | "urgent_report";
export type NotifyPayload = { title: string; body: string; url: string };

/** Tell a member something by web push (Task 7 fills this in: prefs, log, sending). */
export async function notify(
  userId: string,
  kind: NotifyKind,
  payload: NotifyPayload,
): Promise<void> {
  void [userId, kind, payload];
}
