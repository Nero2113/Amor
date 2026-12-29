/**
 * "Home safe?" answers go to a fixed address (/api/checkin), not a Server Action: an installed copy of the
 * app left open across a release calls a Server Action id that no longer exists, so the answer was lost
 * and the note came back on the next page.
 */
export const CHECKIN_URL = "/api/checkin";
export type CheckinAnswer = "safe" | "help";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCheckin(body: unknown): { planId: string; answer: CheckinAnswer } | null {
  if (!body || typeof body !== "object") return null;
  const { planId, answer } = body as Record<string, unknown>;
  if (typeof planId !== "string" || !UUID.test(planId)) return null;
  if (answer !== "safe" && answer !== "help") return null;
  return { planId, answer };
}

export async function saveCheckin(
  planId: string,
  answer: CheckinAnswer,
  fetcher: typeof fetch = fetch,
): Promise<{ ok?: true }> {
  try {
    const res = await fetcher(CHECKIN_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ planId, answer }),
    });
    return res.ok ? { ok: true } : {};
  } catch {
    return {};
  }
}
