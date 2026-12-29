"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { readPayoutAccount, savePayoutAccount, type Payouts } from "./payout-account";
import type { EventPayout } from "./payout-line";

/**
 * The bank account ticket money is paid to, after each event. The account number goes to Paystack and nowhere
 * else: it is never stored, logged or sent back (Amor keeps the last 4 digits).
 */
export type { Payouts } from "./payout-account";
export type Bank = { code: string; name: string };

const P = app.studio.payouts;

async function signedIn() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in?next=%2Fstudio");
  return { supabase, userId: data.claims.sub };
}

/** The signed-in approved organiser, or null. */
async function organiser() {
  const { userId } = await signedIn();
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("organisers")
    .select("organisation")
    .eq("user_id", userId)
    .eq("status", "approved")
    .maybeSingle();
  return data ? { admin, userId, organisation: data.organisation as string } : null;
}

const looksRight = (bankCode: string, accountNumber: string) =>
  typeof bankCode === "string" &&
  /^[0-9A-Za-z]{1,10}$/.test(bankCode) &&
  typeof accountNumber === "string" &&
  /^\d{10}$/.test(accountNumber);

/** Null: none saved yet. Undefined: can't tell (e.g. the database isn't updated yet), so show nothing. */
export async function myPayoutsAction(): Promise<Payouts | null | undefined> {
  const { supabase } = await signedIn();
  return readPayoutAccount((fn, args) => supabase.rpc(fn, args));
}

/** Each of my events with money held or paid out, by event id. Undefined until the database has payouts after
 *  the event (then Studio shows nothing). */
export async function myEventPayoutsAction(): Promise<Record<string, EventPayout> | undefined> {
  const { supabase } = await signedIn();
  const { data, error } = await supabase.rpc("my_event_payouts");
  if (error) return undefined;
  return Object.fromEntries(
    (
      (data ?? []) as {
        event_id: string;
        held_kobo: number;
        status: EventPayout["status"];
        paid_at: string | null;
      }[]
    ).map((r) => [r.event_id, { heldKobo: r.held_kobo, status: r.status, paidAt: r.paid_at }]),
  );
}

export async function listBanksAction(): Promise<{ banks?: Bank[]; error?: string }> {
  if (!(await organiser())) return { error: P.failed };
  try {
    return { banks: (await paystack().listBanks()).sort((a, b) => a.name.localeCompare(b.name)) };
  } catch {
    return { error: P.failed };
  }
}

export async function checkAccountAction(
  bankCode: string,
  accountNumber: string,
): Promise<{ accountName?: string; error?: string }> {
  if (!looksRight(bankCode, accountNumber)) return { error: P.badNumber };
  if (!(await organiser())) return { error: P.failed };
  try {
    return await paystack().resolveAccount(bankCode, accountNumber);
  } catch {
    return { error: P.notFound };
  }
}

export async function savePayoutsAction(
  bankCode: string,
  accountNumber: string,
  confirmedName: string,
): Promise<{ payouts?: Payouts; error?: string }> {
  if (!looksRight(bankCode, accountNumber)) return { error: P.badNumber };
  const me = await organiser();
  if (!me) return { error: P.failed };
  try {
    const client = paystack();
    const bank = (await client.listBanks()).find((b) => b.code === bankCode);
    const { accountName } = await client.resolveAccount(bankCode, accountNumber);
    // Only the account the organiser was shown and said is theirs.
    if (!bank || accountName !== confirmedName) return { error: P.notFound };
    const payouts = {
      bank: bank.name,
      accountName,
      last4: accountNumber.slice(-4),
      confirmed: true,
    };
    const ok = await savePayoutAccount(
      {
        paystack: client,
        rpc: (fn, args) => me.admin.rpc(fn, args),
        userId: me.userId,
        organisation: me.organisation,
      },
      { bankCode, accountNumber, accountName },
      { bank: payouts.bank, name: payouts.accountName, last4: payouts.last4 },
    );
    return ok ? { payouts } : { error: P.failed };
  } catch {
    return { error: P.failed };
  }
}
