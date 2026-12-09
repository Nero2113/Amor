// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { runPlusJob } from "../../../src/lib/plus/job";

const due = (n: string) => ({
  userId: `u${n}`,
  reference: `amor_${n}`,
  authorizationCode: `AUTH_${n}`,
  email: `${n}@example.com`,
  amountKobo: 615229,
});

describe("the Plus job", () => {
  it("charges each saved card, applies what Paystack confirms, marks refusals, then sends due pushes", async () => {
    const d = {
      renewalsDue: vi.fn(async () => [due("a"), due("b"), due("c")]),
      charge: vi.fn(async (r: { reference: string }) => ({
        status: (r.reference === "amor_b"
          ? "failed"
          : r.reference === "amor_c"
            ? "pending"
            : "success") as "success" | "failed" | "pending",
      })),
      applyVerified: vi.fn(async (ref: string) => (ref === "amor_a" ? "issued" : "not_paid")),
      failed: vi.fn(async () => {}),
      tick: vi.fn(async () => [{ userId: "ua", kind: "heads_up", ref: "plus:x" }]),
      push: vi.fn(async () => {}),
    };
    expect(await runPlusJob(d)).toEqual({ charged: 1, failed: 1, pushed: 1 });
    expect(d.charge).toHaveBeenCalledWith(due("a"));
    expect(d.applyVerified).toHaveBeenCalledWith("amor_a", "renewal:amor_a");
    // A charge still pending is left for the reconcile job (it may still succeed); never charged again.
    expect(d.applyVerified).toHaveBeenCalledWith("amor_c", "renewal:amor_c");
    expect(d.failed).toHaveBeenCalledWith("amor_b");
    expect(d.failed).toHaveBeenCalledTimes(1);
  });

  it("one member's error doesn't stop the others", async () => {
    const d = {
      renewalsDue: vi.fn(async () => [due("a"), due("b")]),
      charge: vi.fn(async (r: { reference: string }) => {
        if (r.reference === "amor_a") throw new Error("Paystack charge_authorization: 500");
        return { status: "success" as const };
      }),
      applyVerified: vi.fn(async () => "issued"),
      failed: vi.fn(async () => {}),
      tick: vi.fn(async () => []),
      push: vi.fn(async () => {}),
    };
    expect(await runPlusJob(d)).toEqual({ charged: 1, failed: 0, pushed: 0 });
    // An error isn't a refusal: no grace starts; the reconcile job checks that payment.
    expect(d.failed).not.toHaveBeenCalled();
  });
});
