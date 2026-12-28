import type { Paystack } from "@/lib/payments/paystack";

/**
 * The bank account ticket money is paid to. `confirmed`: it's a Paystack transfer recipient, so Amor can pay the
 * organiser after their events. An account saved before payouts moved to after the event (a split subaccount only)
 * isn't, and the organiser is asked to confirm it again; until then their paid events can't sell.
 */
export type Payouts = { bank: string; accountName: string; last4: string; confirmed: boolean };

type Rpc = (
  fn: string,
  args?: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;
const NOBODY = "00000000-0000-0000-0000-000000000000";
const missing = (code?: string) => code === "PGRST202" || code === "42883";
type Row = { bank_name: string; account_name: string; last4: string; confirmed?: boolean };
const toPayouts = (r: Row | undefined, confirmed: boolean): Payouts | null =>
  r ? { bank: r.bank_name, accountName: r.account_name, last4: r.last4, confirmed } : null;

/** Null: none saved. Undefined: can't tell, so show nothing. Before the database knows transfer recipients,
 *  my_payouts answers, and the old (split) payouts are what works then. */
export async function readPayoutAccount(rpc: Rpc): Promise<Payouts | null | undefined> {
  const now = await rpc("my_payout_account");
  if (!now.error) {
    const r = (now.data as Row[] | null)?.[0];
    return toPayouts(r, r?.confirmed === true);
  }
  if (!missing(now.error.code)) return undefined;
  const old = await rpc("my_payouts");
  if (old.error) return undefined;
  return toPayouts((old.data as Row[] | null)?.[0], true);
}

/**
 * Saves an account Paystack has resolved and the organiser confirmed: a transfer recipient (the full number goes to
 * Paystack only; Amor keeps the bank, the name and the last 4 digits). Before the database is updated, a split
 * subaccount, as payouts worked then.
 */
export async function savePayoutAccount(
  d: {
    paystack: Pick<Paystack, "createTransferRecipient" | "createSubaccount">;
    rpc: Rpc;
    userId: string;
    organisation: string;
  },
  account: { bankCode: string; accountNumber: string; accountName: string },
  saved: { bank: string; name: string; last4: string },
): Promise<boolean> {
  const keep = { p_user: d.userId, p_bank: saved.bank, p_name: saved.name, p_last4: saved.last4 };
  // Does the database take transfer recipients? Asked for nobody, so it saves nothing: "approved organisers
  // only" means yes. Only then is a recipient made at Paystack.
  const probe = await d.rpc("save_payout_recipient", {
    p_user: NOBODY,
    p_recipient: "RCP_check",
    p_bank: "-",
    p_name: "-",
    p_last4: "0000",
  });
  if (probe.error?.code === "42501") {
    const { code } = await d.paystack.createTransferRecipient({
      name: account.accountName,
      bankCode: account.bankCode,
      accountNumber: account.accountNumber,
    });
    const { error } = await d.rpc("save_payout_recipient", { ...keep, p_recipient: code });
    return !error;
  }
  if (!missing(probe.error?.code)) return false;
  const sub = await d.paystack.createSubaccount({
    businessName: d.organisation,
    bankCode: account.bankCode,
    accountNumber: account.accountNumber,
  });
  const old = await d.rpc("save_payouts", {
    p_user: d.userId,
    p_subaccount: sub.code,
    p_bank: saved.bank,
    p_name: saved.name,
    p_last4: saved.last4,
  });
  return !old.error;
}
