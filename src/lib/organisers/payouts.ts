"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";

/**
 * The bank account ticket money is paid to. The account number goes to Paystack and nowhere else: it is
 * never stored, logged or sent back (Amor keeps the last 4 digits).
 */
export type Payouts = { bank: string; accountName: string; last4: string };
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
  const { data, error } = await supabase.rpc("my_payouts");
  if (error) return undefined;
  const r = (data as { bank_name: string; account_name: string; last4: string }[])[0];
  return r ? { bank: r.bank_name, accountName: r.account_name, last4: r.last4 } : null;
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
    const { code } = await client.createSubaccount({
      businessName: me.organisation,
      bankCode,
      accountNumber,
    });
    const payouts = { bank: bank.name, accountName, last4: accountNumber.slice(-4) };
    const { error } = await me.admin.rpc("save_payouts", {
      p_user: me.userId,
      p_subaccount: code,
      p_bank: payouts.bank,
      p_name: payouts.accountName,
      p_last4: payouts.last4,
    });
    return error ? { error: P.failed } : { payouts };
  } catch {
    return { error: P.failed };
  }
}
