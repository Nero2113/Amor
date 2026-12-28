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
/** organiser_pushes_due's answers in turn; the job's other steps (payouts, door tries) find nothing to do. */
const pushes = (...answers: { data: unknown; error: unknown }[]) =>
  rpc.mockImplementation(async (fn: string) =>
    fn === "organiser_pushes_due"
      ? (answers.shift() ?? { data: [], error: null })
      : { data: fn === "purge_door_tries" ? 0 : [], error: null },
  );
const pushCalls = () => rpc.mock.calls.filter(([fn]) => fn === "organiser_pushes_due").length;

describe("mixers job: organisers' new events", () => {
  beforeEach(() => {
    rpc.mockReset();
    notify.mockReset();
  });

  it("claims again while a full batch of 500 comes back", async () => {
    pushes(
      { data: batch(500), error: null },
      { data: batch(500), error: null },
      { data: batch(3), error: null },
    );
    expect((await run()).status).toBe(200);
    expect(pushCalls()).toBe(3);
    expect(notify).toHaveBeenCalledTimes(1003);
  });

  it("stops after a short batch, or an error, without failing the job", async () => {
    pushes({ data: [], error: null });
    expect((await run()).status).toBe(200);
    expect(pushCalls()).toBe(1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockReset();
    pushes({ data: null, error: { code: "PGRST202" } });
    expect((await run()).status).toBe(200);
    expect(pushCalls()).toBe(1);
  });

  it("then pays organisers and clears old door tries, and neither fails the job (even before the database has them)", async () => {
    pushes();
    expect((await run()).status).toBe(200);
    const called = rpc.mock.calls.map(([fn]) => fn);
    expect(called).toEqual(
      expect.arrayContaining(["release_event_payouts", "payouts_to_check", "purge_door_tries"]),
    );
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const answer of [
      { data: null, error: { code: "PGRST202" } },
      { data: null, error: { code: "57014" } },
      undefined,
    ]) {
      rpc
        .mockReset()
        .mockImplementation(async (fn: string) =>
          fn === "organiser_pushes_due" ? { data: [], error: null } : answer,
        );
      expect((await run()).status).toBe(200);
    }
    // Before the live migration, missing functions aren't errors worth logging.
    quiet.mockClear();
    rpc
      .mockReset()
      .mockImplementation(async (fn: string) =>
        fn === "organiser_pushes_due"
          ? { data: [], error: null }
          : { data: null, error: { code: "PGRST202" } },
      );
    await run();
    expect(quiet).not.toHaveBeenCalled();
  });
});
