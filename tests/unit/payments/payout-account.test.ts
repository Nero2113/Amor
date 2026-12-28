import { describe, expect, it, vi } from "vitest";
import { readPayoutAccount, savePayoutAccount } from "../../../src/lib/organisers/payout-account";

type Rpc = (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: { code?: string } | null }>;
const answers = (map: Record<string, { data: unknown; error: { code?: string } | null }>) =>
  vi.fn<Rpc>(async (fn) => map[fn] ?? { data: null, error: { code: "PGRST202" } });
const missing = { data: null, error: { code: "PGRST202" } };
/** A database with save_payout_recipient: the check (no such organiser) is refused, a real save answers `real`. */
const withRecipients = (real: { data: unknown; error: { code?: string } | null }) =>
  vi.fn<Rpc>(async (fn, args) =>
    fn !== "save_payout_recipient"
      ? missing
      : args?.p_user === "00000000-0000-0000-0000-000000000000"
        ? { data: null, error: { code: "42501" } }
        : real,
  );

describe("the organiser's payout account", () => {
  it("is confirmed once it's a transfer recipient; an older subaccount-only one needs confirming", async () => {
    const row = (confirmed: boolean) => ({
      data: [{ bank_name: "Test Bank", account_name: "TEST ACCOUNT", last4: "6789", confirmed }],
      error: null,
    });
    expect(await readPayoutAccount(answers({ my_payout_account: row(true) }))).toEqual({
      bank: "Test Bank",
      accountName: "TEST ACCOUNT",
      last4: "6789",
      confirmed: true,
    });
    expect((await readPayoutAccount(answers({ my_payout_account: row(false) })))?.confirmed).toBe(
      false,
    );
    expect(
      await readPayoutAccount(answers({ my_payout_account: { data: [], error: null } })),
    ).toBeNull();
  });

  it("before the database is updated, the old answer stands (payouts still work the old way)", async () => {
    const rpc = answers({
      my_payout_account: missing,
      my_payouts: {
        data: [{ bank_name: "Test Bank", account_name: "TEST ACCOUNT", last4: "6789" }],
        error: null,
      },
    });
    expect(await readPayoutAccount(rpc)).toEqual({
      bank: "Test Bank",
      accountName: "TEST ACCOUNT",
      last4: "6789",
      confirmed: true,
    });
    // Can't tell at all: undefined, so Studio shows nothing rather than a wrong prompt.
    expect(await readPayoutAccount(answers({}))).toBeUndefined();
    expect(
      await readPayoutAccount(
        answers({ my_payout_account: { data: null, error: { code: "57014" } } }),
      ),
    ).toBeUndefined();
  });
});

describe("saving the payout account", () => {
  const paystack = () => ({
    createTransferRecipient: vi.fn(async () => ({ code: "RCP_new" })),
    createSubaccount: vi.fn(async () => ({ code: "ACCT_new" })),
  });
  const details = { bankCode: "001", accountNumber: "0123456789", accountName: "TEST ACCOUNT" };
  const saved = { bank: "Test Bank", name: "TEST ACCOUNT", last4: "6789" };

  it("makes a transfer recipient and saves it (only the last 4 digits)", async () => {
    const p = paystack();
    const rpc = withRecipients({ data: null, error: null });
    expect(
      await savePayoutAccount(
        { paystack: p, rpc, userId: "u1", organisation: "Vibes" },
        details,
        saved,
      ),
    ).toBe(true);
    expect(p.createTransferRecipient).toHaveBeenCalledWith({
      name: "TEST ACCOUNT",
      bankCode: "001",
      accountNumber: "0123456789",
    });
    expect(p.createSubaccount).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("save_payout_recipient", {
      p_user: "u1",
      p_recipient: "RCP_new",
      p_bank: "Test Bank",
      p_name: "TEST ACCOUNT",
      p_last4: "6789",
    });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("0123456789");
  });

  it("before the database is updated, it saves a subaccount as before (no transfer recipient is made)", async () => {
    const p = paystack();
    const rpc = answers({
      save_payout_recipient: missing,
      save_payouts: { data: null, error: null },
    });
    expect(
      await savePayoutAccount(
        { paystack: p, rpc, userId: "u1", organisation: "Vibes" },
        details,
        saved,
      ),
    ).toBe(true);
    expect(p.createTransferRecipient).not.toHaveBeenCalled();
    expect(p.createSubaccount).toHaveBeenCalledWith({
      businessName: "Vibes",
      bankCode: "001",
      accountNumber: "0123456789",
    });
    expect(rpc).toHaveBeenLastCalledWith("save_payouts", {
      p_user: "u1",
      p_subaccount: "ACCT_new",
      p_bank: "Test Bank",
      p_name: "TEST ACCOUNT",
      p_last4: "6789",
    });
  });

  it("any other database error is a failure", async () => {
    const rpc = withRecipients({ data: null, error: { code: "57014" } });
    expect(
      await savePayoutAccount(
        { paystack: paystack(), rpc, userId: "u1", organisation: "V" },
        details,
        saved,
      ),
    ).toBe(false);
  });
});
