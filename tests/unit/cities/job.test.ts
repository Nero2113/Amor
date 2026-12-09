import { describe, expect, it } from "vitest";
import { runCityJob, type CityPush } from "@/lib/cities/job";

const due = (n: number, typedOnly = false): CityPush[] =>
  Array.from({ length: n }, (_, i) => ({
    cityId: "abuja",
    cityName: "Abuja",
    userId: `u${i}`,
    typedOnly,
  }));

describe("runCityJob", () => {
  it("sends each push and marks it sent", async () => {
    const sent: string[] = [];
    const marked: string[] = [];
    const r = await runCityJob({
      due: async () => due(3),
      send: async (userId) => void sent.push(userId),
      markSent: async (_c, userId) => (marked.push(userId), true),
    });
    expect(r).toEqual({ sent: 3, failed: 0 });
    expect(sent).toEqual(["u0", "u1", "u2"]);
    expect(marked).toEqual(["u0", "u1", "u2"]);
  });

  it("claims each push before sending, so an overlapping run never sends it again", async () => {
    const claimed = new Set<string>();
    const sent: string[] = [];
    const run = () =>
      runCityJob({
        due: async () => due(2),
        send: async (userId) => void sent.push(userId),
        markSent: async (_c, userId) => (claimed.has(userId) ? false : (claimed.add(userId), true)),
      });
    const [a, b] = await Promise.all([run(), run()]);
    expect(sent.sort()).toEqual(["u0", "u1"]);
    expect(a.sent + b.sent).toBe(2);
  });

  it("carries on after a send fails", async () => {
    const r = await runCityJob({
      due: async () => due(3),
      send: async (userId) => {
        if (userId === "u1") throw new Error("push service down");
      },
      markSent: async () => true,
    });
    expect(r).toEqual({ sent: 2, failed: 1 });
  });

  it("tells someone who typed the city name to pick their area", async () => {
    const payloads: { title: string; body: string; url: string }[] = [];
    await runCityJob({
      due: async () => [...due(1), ...due(1, true)],
      send: async (_u, p) => void payloads.push(p),
      markSent: async () => true,
    });
    expect(payloads[0]).toEqual({
      title: "Amor is open in Abuja",
      body: "Your first people are waiting. Come say hi.",
      url: "/discover",
    });
    expect(payloads[1]).toEqual({
      title: "Amor is open in Abuja",
      body: "Pick your area to start meeting people.",
      url: "/city",
    });
  });
});
