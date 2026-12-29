// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createNotifier, PREF_FOR, type PushDeps } from "@/lib/push/core";

function deps(over: Partial<PushDeps> = {}) {
  const sent: string[] = [];
  const logged: string[] = [];
  const removed: string[] = [];
  const d: PushDeps = {
    allowed: vi.fn(async () => true),
    subscriptions: vi.fn(async () => [
      { endpoint: "https://push.example/1", p256dh: "k", auth: "a" },
      { endpoint: "https://push.example/2", p256dh: "k", auth: "a" },
    ]),
    log: vi.fn(async (_u, kind) => void logged.push(kind)),
    send: vi.fn(async (sub) => {
      sent.push(sub.endpoint);
      return 201;
    }),
    remove: vi.fn(async (endpoint) => void removed.push(endpoint)),
    ...over,
  };
  return { d, sent, logged, removed };
}
const payload = { title: "Hi", body: "Hello", url: "/chats" };

describe("notify", () => {
  it("sends nothing (and logs nothing) when the member turned that kind off", async () => {
    const { d, sent, logged } = deps({ allowed: vi.fn(async () => false) });
    await createNotifier(d)("u1", "message", payload);
    expect(sent).toEqual([]);
    expect(logged).toEqual([]);
    expect(d.allowed).toHaveBeenCalledWith("u1", "messages");
  });

  it("sends to every device and logs once", async () => {
    const { d, sent, logged } = deps();
    await createNotifier(d)("u1", "match", payload);
    expect(sent).toEqual(["https://push.example/1", "https://push.example/2"]);
    expect(logged).toEqual(["match"]);
    expect(d.allowed).toHaveBeenCalledWith("u1", "matches");
  });

  it("forgets a device the push service says is gone (404/410)", async () => {
    const { d, removed } = deps({
      send: vi.fn(async (sub) => (sub.endpoint.endsWith("/2") ? 410 : 201)),
    });
    await createNotifier(d)("u1", "expiry", payload);
    expect(removed).toEqual(["https://push.example/2"]);
    expect(d.allowed).toHaveBeenCalledWith("u1", "expiry_warnings");
  });

  it("urgent reports always reach moderators", async () => {
    const { d, sent } = deps({ allowed: vi.fn(async () => false) });
    await createNotifier(d)("staff1", "urgent_report", payload);
    expect(sent).toHaveLength(2);
    expect(d.allowed).not.toHaveBeenCalled();
  });
});

describe("date pushes", () => {
  it("date plans follow the Dates switch; Home safe? always goes out", () => {
    expect(PREF_FOR.date).toBe("dates");
    expect(PREF_FOR.date_checkin).toBeNull();
  });
  it("sends Home safe? even when every switch is off", async () => {
    const { d, sent } = deps({ allowed: vi.fn(async () => false) });
    await createNotifier(d)("u1", "date_checkin", payload);
    expect(sent).toHaveLength(2);
    expect(d.allowed).not.toHaveBeenCalled();
  });

  it("news from an organiser you follow follows the Mixers and events switch", async () => {
    const { d } = deps();
    await createNotifier(d)("u1", "organiser_event", payload);
    expect(d.allowed).toHaveBeenCalledWith("u1", "mixers");
  });
});
