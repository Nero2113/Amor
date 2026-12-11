import { describe, expect, it } from "vitest";
import { loadOffer } from "@/lib/plus/data";

describe("loadOffer", () => {
  it("takes the Plus price from the database, not from the code", async () => {
    const calls: [string, unknown][] = [];
    const supabase = {
      rpc: async (name: string, args?: unknown) => {
        calls.push([name, args]);
        return { data: name === "plus_price" ? 700000 : 722000, error: null };
      },
    };
    const offer = await loadOffer(supabase as never);
    expect(offer).toEqual({ priceKobo: 700000, amountKobo: 722000 });
    expect(calls).toContainEqual(["checkout_amount", { p_price: 700000 }]);
  });
});
