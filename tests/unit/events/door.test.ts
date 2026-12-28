import { beforeEach, describe, expect, test, vi } from "vitest";
import app from "@/content/app.json";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "u1" } } }) },
    rpc,
  }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { doorEventAction, scanEventTicketAction } = await import("@/lib/events/door");
const { doorLinkOpen } = await import("@/lib/events/door-window");
const D = app.studio.door;

beforeEach(() => rpc.mockReset());

describe("doorLinkOpen", () => {
  const start = "2027-01-10T18:00:00Z";
  const end = "2027-01-10T22:00:00Z";
  test.each([
    ["2027-01-10T15:59:59Z", false],
    ["2027-01-10T16:00:00Z", true],
    ["2027-01-10T23:00:00Z", true],
    ["2027-01-10T23:00:01Z", false],
  ])("at %s: %s", (now, open) => expect(doorLinkOpen(start, end, now)).toBe(open));
});

describe("doorEventAction", () => {
  test.each(["PGRST202", "42883"])(
    "says scanning is off before the database has it (%s)",
    async (code) => {
      rpc.mockResolvedValue({ data: null, error: { code } });
      expect(await doorEventAction("e1")).toBe("off");
    },
  );
  test("nothing for someone who can't scan, or a bad id", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await doorEventAction("e1")).toBeNull();
    rpc.mockResolvedValue({ data: null, error: { code: "22P02" } });
    expect(await doorEventAction("x")).toBeNull();
  });
  test("any other failure is an error, not a missing event", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } });
    await expect(doorEventAction("e1")).rejects.toThrow();
  });
  test("the event's name", async () => {
    rpc.mockResolvedValue({ data: [{ name: "Games Night" }], error: null });
    expect(await doorEventAction("e1")).toEqual({ name: "Games Night" });
  });
});

describe("scanEventTicketAction", () => {
  const row = (result: string, first_name?: string, ticket_name?: string) =>
    rpc.mockResolvedValue({ data: [{ result, first_name, ticket_name }], error: null });
  test("welcomes a first scan and flags a second", async () => {
    row("ok", "Ada", "VIP");
    expect(await scanEventTicketAction("e1", "t")).toEqual({
      ok: true,
      message: "Ada · VIP: welcome in!",
    });
    expect(rpc).toHaveBeenCalledWith("scan_event_ticket", { p_event: "e1", p_token: "t" });
    row("already", "Ada", "VIP");
    expect(await scanEventTicketAction("e1", "t")).toEqual({
      ok: false,
      message: "Already scanned: Ada · VIP",
    });
  });
  test.each([
    ["wrong_event", D.wrongEvent],
    ["unknown", D.unknown],
    ["not_open", D.notOpen],
    ["paused", D.paused],
  ])("%s", async (result, message) => {
    row(result);
    expect(await scanEventTicketAction("e1", "t")).toEqual({ ok: false, message });
  });
  test("turns away a banned or suspended holder, unnamed", async () => {
    row("refused");
    expect(await scanEventTicketAction("e1", "t")).toEqual({ ok: false, message: D.holderRefused });
  });
  test.each([
    ["42501", D.refused],
    ["PGRST202", D.off],
  ])("lasting error %s: the camera doesn't ask again", async (code, message) => {
    rpc.mockResolvedValue({ data: null, error: { code } });
    expect(await scanEventTicketAction("e1", "t")).toEqual({ ok: false, message });
  });
  test("a passing failure can be read again", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014" } });
    expect(await scanEventTicketAction("e1", "t")).toEqual({
      ok: false,
      message: D.failed,
      retry: true,
    });
  });
  test("an empty answer isn't asked again", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await scanEventTicketAction("e1", "t")).toEqual({ ok: false, message: D.failed });
  });
});
