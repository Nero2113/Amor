// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const notify = vi.fn();
vi.mock("@/lib/jobs/secret", () => ({ jobAllowed: () => true }));
vi.mock("@/lib/mixers/job", () => ({ runMixerJob: async () => ({}) }));
vi.mock("@/lib/payments/paystack", () => ({ paystack: () => ({}) }));
vi.mock("@/lib/payments/server", () => ({ markRefund: vi.fn(), serverApply: () => vi.fn() }));
vi.mock("@/lib/push/notify", () => ({ notify: (...a: unknown[]) => notify(...a) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

const { POST } = await import("@/app/app/api/jobs/mixers/route");

const batch = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    user_id: `u${i}`,
    event_id: "e",
    event_name: "Beach Party",
    organisation: "Lagos Vibes",
  }));
const run = () => POST(new Request("http://app.localhost/api/jobs/mixers", { method: "POST" }));

describe("mixers job: organisers' new events", () => {
  beforeEach(() => {
    rpc.mockReset();
    notify.mockReset();
  });

  it("claims again while a full batch of 500 comes back", async () => {
    rpc
      .mockResolvedValueOnce({ data: batch(500), error: null })
      .mockResolvedValueOnce({ data: batch(500), error: null })
      .mockResolvedValueOnce({ data: batch(3), error: null });
    expect((await run()).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(3);
    expect(notify).toHaveBeenCalledTimes(1003);
  });

  it("stops after a short batch, or an error, without failing the job", async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect((await run()).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockReset().mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    expect((await run()).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
