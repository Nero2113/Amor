import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { naira } from "@/lib/mixers/types";
import type { Payouts } from "./payout-account";

const P = app.studio.payouts;

/** An event's money, from my_event_payouts. `held`: waiting for 24 hours after the end. */
export type EventPayout = {
  heldKobo: number;
  status: "held" | "pending" | "sent" | "failed";
  paidAt: string | null;
};

/** The line under a paid event in Studio. */
export function payoutLine(p: EventPayout, account: Payouts | null | undefined): string {
  const bank = (s: string) =>
    s.replace("{bank}", () => account?.bank ?? "").replace("{last4}", () => account?.last4 ?? "");
  if (p.status === "sent")
    return p.paidAt
      ? P.paidOut.replace("{date}", lagosLabel(p.paidAt).split(",")[0]!)
      : P.paidOut.replace(" on {date}", "");
  if (p.status === "failed") return P.payoutFailed;
  if (p.status === "pending") return bank(P.sending);
  const amount = naira(p.heldKobo);
  if (!account?.confirmed) return P.heldConfirm.replace("{amount}", amount);
  return bank(P.held.replace("{amount}", amount));
}
