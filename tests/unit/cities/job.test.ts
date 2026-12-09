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
      markSent: async (_c, userId) => void marked.push(userId),
    });
    expect(r).toEqual({ sent: 3, failed: 0 });
    expect(sent).toEqual(["u0", "u1", "u2"]);
    expect(marked).toEqual(["u0", "u1", "u2"]);
  });

  it("leaves a failed send unmarked for the next run, and carries on", async () => {
    const marked: string[] = [];
    const r = await runCityJob({
      due: async () => due(3),
      send: async (userId) => {
        if (userId === "u1") throw new Error("push service down");
      },
      markSent: async (_c, userId) => void marked.push(userId),
    });
    expect(r).toEqual({ sent: 2, failed: 1 });
    expect(marked).toEqual(["u0", "u2"]);
  });

  it("tells someone who typed the city name to pick their area", async () => {
    const payloads: { title: string; body: string; url: string }[] = [];
    await runCityJob({
      due: async () => [...due(1), ...due(1, true)],
      send: async (_u, p) => void payloads.push(p),
      markSent: async () => {},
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
