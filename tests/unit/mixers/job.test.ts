// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { runMixerJob } from "../../../src/lib/mixers/job";

describe("the mixers job", () => {
  it("sends due pushes, re-checks waiting payments and sends refunds", async () => {
    const d = {
      tick: vi.fn(async () => [
        { userId: "u1", kind: "offer", ref: "w1", mixerId: "m1" },
        { userId: "u2", kind: "sit_yes", ref: "r1", mixerId: "m1" },
      ]),
      push: vi.fn(async () => {}),
      toReconcile: vi.fn(async () => ["amor_a", "amor_b"]),
      applyVerified: vi.fn(async (ref: string) => (ref === "amor_a" ? "issued" : "not_paid")),
      refundsDue: vi.fn(async () => ["amor_c"]),
      refund: vi.fn(async () => ({ ok: true })),
      markRefund: vi.fn(async () => {}),
    };
    expect(await runMixerJob(d)).toEqual({ pushed: 2, reconciled: 1, refunds: 1 });
    expect(d.applyVerified).toHaveBeenCalledWith("amor_a", "reconcile:amor_a");
    expect(d.refund).toHaveBeenCalledWith("amor_c");
    expect(d.markRefund).toHaveBeenCalledWith("amor_c", "sent");
  });

  it("one failure doesn't stop the rest; a refund Paystack refuses is left for next time", async () => {
    const d = {
      tick: vi.fn(async () => [
        { userId: "u1", kind: "offer", ref: "w1", mixerId: "m1" },
        { userId: "u2", kind: "offer", ref: "w2", mixerId: "m1" },
      ]),
      push: vi.fn(async (p: { userId: string }) => {
        if (p.userId === "u1") throw new Error("push service down");
      }),
      toReconcile: vi.fn(async () => []),
      applyVerified: vi.fn(async () => "issued"),
      refundsDue: vi.fn(async () => ["amor_c"]),
      refund: vi.fn(async () => {
        throw new Error("Paystack refund: 500");
      }),
      markRefund: vi.fn(async () => {}),
    };
    expect(await runMixerJob(d)).toEqual({ pushed: 1, reconciled: 0, refunds: 0 });
    expect(d.markRefund).not.toHaveBeenCalled();
  });
});

describe("the mixers job's order", () => {
  it("sends refunds before re-checking payments, so a slow re-check can't hold back money owed", async () => {
    const order: string[] = [];
    await runMixerJob({
      tick: async () => [],
      push: async () => {},
      toReconcile: async () => {
        order.push("reconcile");
        return [];
      },
      applyVerified: async () => "issued",
      refundsDue: async () => {
        order.push("refunds");
        return [];
      },
      refund: async () => ({ ok: true }),
      markRefund: async () => {},
    });
    expect(order).toEqual(["refunds", "reconcile"]);
  });
});
