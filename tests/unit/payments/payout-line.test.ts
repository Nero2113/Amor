import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { payoutLine } from "@/lib/organisers/payout-line";

const P = app.studio.payouts;
const account = { bank: "Test Bank", accountName: "TEST ACCOUNT", last4: "6789", confirmed: true };

describe("what Studio says about an event's money", () => {
  it("held until 24 hours after the event, naming the account it goes to", () => {
    expect(payoutLine({ heldKobo: 1_800_000, status: "held", paidAt: null }, account)).toBe(
      "Held: ₦18,000 — paid to Test Bank ····6789 24 hours after the event",
    );
  });
  it("an account that isn't confirmed yet asks to be", () => {
    expect(
      payoutLine(
        { heldKobo: 450_050, status: "held", paidAt: null },
        { ...account, confirmed: false },
      ),
    ).toBe(P.heldConfirm.replace("{amount}", "₦4,500.50"));
    expect(payoutLine({ heldKobo: 450_000, status: "held", paidAt: null }, null)).toBe(
      P.heldConfirm.replace("{amount}", "₦4,500"),
    );
  });
  it("on its way, paid out (with the Lagos date), or failed", () => {
    expect(payoutLine({ heldKobo: 1, status: "pending", paidAt: null }, account)).toBe(
      P.sending.replace("{bank}", "Test Bank").replace("{last4}", "6789"),
    );
    expect(
      payoutLine({ heldKobo: 1, status: "sent", paidAt: "2027-01-11T23:30:00Z" }, account),
    ).toBe("Paid out on Tue 12 Jan");
    expect(payoutLine({ heldKobo: 1, status: "failed", paidAt: null }, account)).toBe(
      "Payout failed — we're on it",
    );
  });
});
