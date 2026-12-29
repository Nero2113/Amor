// @vitest-environment node
import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { applyVerified } from "../../../src/lib/payments/apply";
import { handleWebhook } from "../../../src/lib/payments/webhook";

const verified = (status: "success" | "failed", amountKobo = 1025381) => ({
  status,
  amountKobo,
  currency: "NGN",
  id: 77,
});

describe("applying a payment", () => {
  it("only a payment Paystack says succeeded is applied, with Paystack's own amount", async () => {
    const apply = vi.fn(async () => "issued");
    const onIssued = vi.fn(async () => {});
    const failed = { verify: vi.fn(async () => verified("failed")), apply, onIssued };
    expect(await applyVerified("amor_r1", "charge.success:77", failed)).toBe("not_paid");
    expect(apply).not.toHaveBeenCalled();
    const ok = { verify: vi.fn(async () => verified("success", 1025381)), apply, onIssued };
    expect(await applyVerified("amor_r1", "charge.success:77", ok)).toBe("issued");
    expect(apply).toHaveBeenCalledWith({
      reference: "amor_r1",
      amountKobo: 1025381,
      currency: "NGN",
      paystackId: 77,
      eventKey: "charge.success:77",
    });
    expect(onIssued).toHaveBeenCalledWith("amor_r1");
  });

  it("a reference Paystack doesn't know is not applied", async () => {
    const apply = vi.fn(async () => "issued");
    expect(
      await applyVerified("amor_x", "k", {
        verify: async () => null,
        apply,
        onIssued: async () => {},
      }),
    ).toBe("not_paid");
    expect(apply).not.toHaveBeenCalled();
  });

  it("a duplicate doesn't push the ticket again", async () => {
    const onIssued = vi.fn(async () => {});
    await applyVerified("amor_r1", "k", {
      verify: async () => verified("success"),
      apply: async () => "duplicate",
      onIssued,
    });
    expect(onIssued).not.toHaveBeenCalled();
  });
});

const SECRET = "sk_test_webhook";
// Amor's references look like this (start_checkout makes them).
const R1 = `amor_${"a".repeat(32)}`;
const R2 = `amor_${"b".repeat(32)}`;
const sign = (b: string) => createHmac("sha512", SECRET).update(b).digest("hex");
const deps = () => ({
  secret: SECRET,
  applyVerified: vi.fn(async () => "issued"),
  markRefund: vi.fn(async () => {}),
  settlePayout: vi.fn(async () => "ok"),
});
const PAYOUT = "amor_payout_0b5e2f6c-1d2a-4c3b-9e8f-7a6b5c4d3e2f";

describe("Paystack's webhook", () => {
  it("refuses a body without a valid signature, and applies nothing", async () => {
    const d = deps();
    const body = JSON.stringify({
      event: "charge.success",
      data: { reference: R1, id: 77 },
    });
    expect(await handleWebhook(body, "bad", d)).toBe(401);
    expect(await handleWebhook(body, null, d)).toBe(401);
    expect(d.applyVerified).not.toHaveBeenCalled();
  });

  it("a successful charge is checked and applied once per Paystack event", async () => {
    const d = deps();
    const body = JSON.stringify({
      event: "charge.success",
      data: { reference: R1, id: 77 },
    });
    expect(await handleWebhook(body, sign(body), d)).toBe(200);
    expect(d.applyVerified).toHaveBeenCalledWith(R1, "charge.success:77");
  });

  it("refund results are recorded", async () => {
    const d = deps();
    const done = JSON.stringify({
      event: "refund.processed",
      data: { transaction_reference: R1 },
    });
    const failed = JSON.stringify({
      event: "refund.failed",
      data: { transaction_reference: R2 },
    });
    expect(await handleWebhook(done, sign(done), d)).toBe(200);
    expect(await handleWebhook(failed, sign(failed), d)).toBe(200);
    expect(d.markRefund).toHaveBeenCalledWith(R1, "refunded");
    expect(d.markRefund).toHaveBeenCalledWith(R2, "failed");
  });

  it("payout transfers' results are checked with Paystack, whatever the webhook says", async () => {
    const d = deps();
    for (const event of ["transfer.success", "transfer.failed", "transfer.reversed"]) {
      const body = JSON.stringify({ event, data: { reference: PAYOUT, amount: 1 } });
      expect(await handleWebhook(body, sign(body), d)).toBe(200);
    }
    expect(d.settlePayout).toHaveBeenCalledTimes(3);
    expect(d.settlePayout).toHaveBeenCalledWith(PAYOUT);
    // Not one of Amor's payouts (a charge's reference, or someone else's transfer): ignored.
    for (const reference of [R1, "someone_elses_transfer"]) {
      const body = JSON.stringify({ event: "transfer.success", data: { reference } });
      expect(await handleWebhook(body, sign(body), d)).toBe(200);
    }
    expect(d.settlePayout).toHaveBeenCalledTimes(3);
    const unsigned = JSON.stringify({ event: "transfer.success", data: { reference: PAYOUT } });
    expect(await handleWebhook(unsigned, "bad", d)).toBe(401);
    expect(d.settlePayout).toHaveBeenCalledTimes(3);
  });

  it("other events, and payments that aren't Amor's, are acknowledged and ignored", async () => {
    const d = deps();
    const other = JSON.stringify({ event: "subscription.create", data: {} });
    const notOurs = JSON.stringify({
      event: "charge.success",
      data: { reference: "someone_else", id: 1 },
    });
    expect(await handleWebhook(other, sign(other), d)).toBe(200);
    expect(await handleWebhook(notOurs, sign(notOurs), d)).toBe(200);
    expect(d.applyVerified).not.toHaveBeenCalled();
  });
});
