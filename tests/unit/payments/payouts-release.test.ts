import { describe, expect, it, vi } from "vitest";
import {
  payoutStatus,
  runPayoutRelease,
  settlePayout,
  type PayoutRow,
  type ReleaseDeps,
} from "../../../src/lib/organisers/release";

const REF = "amor_payout_0b5e2f6c-1d2a-4c3b-9e8f-7a6b5c4d3e2f";
const row: PayoutRow = { reference: REF, amountKobo: 900_000, recipient: "RCP_abc" };

function deps(over: Partial<ReleaseDeps> = {}) {
  const d = {
    due: vi.fn<ReleaseDeps["due"]>(async () => []),
    toCheck: vi.fn<ReleaseDeps["toCheck"]>(async () => []),
    transfer: vi.fn<ReleaseDeps["transfer"]>(async () => ({
      accepted: true as const,
      status: "pending",
      transferCode: "TRF_1",
    })),
    verify: vi.fn<ReleaseDeps["verify"]>(async () => null),
    mark: vi.fn<ReleaseDeps["mark"]>(async () => "ok"),
    reason: "Amor: ticket money",
    ...over,
  };
  return d;
}

describe("Paystack's transfer statuses", () => {
  it("success is sent; reversed is reversed; refusals are failed; anything else is still on its way", () => {
    expect(payoutStatus("success")).toBe("sent");
    expect(payoutStatus("reversed")).toBe("reversed");
    for (const s of ["failed", "abandoned", "rejected", "blocked"])
      expect(payoutStatus(s)).toBe("failed");
    for (const s of ["pending", "otp", "processing", "received", "queued", "whatever"])
      expect(payoutStatus(s)).toBe("pending");
  });
});

describe("releasing organisers' money after the event", () => {
  it("sends each due payout from Amor's balance once, and records that Paystack has it", async () => {
    const d = deps({ due: vi.fn(async () => [row]) });
    expect(await runPayoutRelease(d)).toEqual({ sent: 1, checked: 0 });
    expect(d.transfer).toHaveBeenCalledExactlyOnceWith({
      amountKobo: 900_000,
      recipient: "RCP_abc",
      reference: REF,
      reason: "Amor: ticket money",
    });
    // Not "sent" on Paystack's first answer: its verify API (or the verified webhook) says when it's done.
    expect(d.mark).toHaveBeenCalledExactlyOnceWith(REF, "pending", 900_000, "TRF_1");
  });

  it("a refused transfer is checked with Paystack before it's called failed", async () => {
    const d = deps({
      due: vi.fn(async () => [row]),
      transfer: vi.fn(async () => ({ accepted: false as const, message: "Insufficient balance" })),
    });
    await runPayoutRelease(d);
    expect(d.verify).toHaveBeenCalledWith(REF);
    // Paystack's reason goes with it, for staff.
    expect(d.mark).toHaveBeenCalledExactlyOnceWith(
      REF,
      "failed",
      null,
      null,
      "Insufficient balance",
    );

    // Paystack already had this reference (it went before): what it says wins, nothing is sent twice.
    const again = deps({
      due: vi.fn(async () => [row]),
      transfer: vi.fn(async () => ({ accepted: false as const })),
      verify: vi.fn(async () => ({
        status: "success",
        amountKobo: 900_000,
        transferCode: "TRF_9",
      })),
    });
    await runPayoutRelease(again);
    expect(again.mark).toHaveBeenCalledExactlyOnceWith(REF, "sent", 900_000, "TRF_9");
  });

  it("no answer from Paystack leaves it pending, for the check 15 minutes later; one failure never stops the rest", async () => {
    const other = { ...row, reference: REF.replace("0b5e", "1c6f") };
    const transfer = vi
      .fn<ReleaseDeps["transfer"]>()
      .mockRejectedValueOnce(new Error("Paystack transfer: 503"))
      .mockResolvedValueOnce({ accepted: true, status: "pending" });
    const d = deps({ due: vi.fn(async () => [row, other]), transfer });
    expect(await runPayoutRelease(d)).toEqual({ sent: 1, checked: 0 });
    expect(d.mark).toHaveBeenCalledExactlyOnceWith(other.reference, "pending", 900_000, null);
  });

  it("checks quiet transfers with Paystack, and sends one Paystack never got (same reference)", async () => {
    const known = { ...row, reference: REF.replace("0b5e", "1c6f") };
    const d = deps({
      toCheck: vi.fn(async () => [row, known]),
      verify: vi.fn(async (ref: string) =>
        ref === known.reference ? { status: "failed", amountKobo: 900_000 } : null,
      ),
    });
    expect(await runPayoutRelease(d)).toEqual({ sent: 1, checked: 2 });
    expect(d.transfer).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reference: REF }));
    expect(d.mark).toHaveBeenCalledWith(known.reference, "failed", 900_000, null);
    expect(d.mark).toHaveBeenCalledWith(REF, "pending", 900_000, "TRF_1");
  });
});

describe("a transfer webhook", () => {
  it("is trusted only through Paystack's verify API", async () => {
    const d = deps({
      verify: vi.fn(async () => ({
        status: "success",
        amountKobo: 900_000,
        transferCode: "TRF_1",
      })),
    });
    expect(await settlePayout(REF, d)).toBe("ok");
    expect(d.mark).toHaveBeenCalledExactlyOnceWith(REF, "sent", 900_000, "TRF_1");
  });

  it("does nothing when Paystack doesn't know the reference", async () => {
    const d = deps();
    expect(await settlePayout(REF, d)).toBe("unknown");
    expect(d.mark).not.toHaveBeenCalled();
  });
});
