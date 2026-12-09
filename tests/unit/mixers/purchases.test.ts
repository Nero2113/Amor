// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => null }));

describe("Purchases", () => {
  it("shows payments that went through, never unfinished checkouts or declined card renewals", async () => {
    const { loadPurchases } = await import("../../../src/lib/mixers/data");
    const row = (reference: string, status: string) => ({
      reference,
      mixer_name: "Amor Plus",
      class_name: "Monthly renewal",
      price_kobo: 600000,
      fee_kobo: 19290,
      amount_kobo: 619290,
      status,
      paid_at: null,
      refunded_at: null,
    });
    const supabase = {
      rpc: async () => ({
        data: [row("amor_a", "paid"), row("amor_b", "initiated"), row("amor_c", "failed")],
        error: null,
      }),
    };
    const list = await loadPurchases(supabase as never);
    expect(list.map((p) => p.reference)).toEqual(["amor_a"]);
  });
});
