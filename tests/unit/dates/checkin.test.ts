import { describe, expect, it, vi } from "vitest";
import { CHECKIN_URL, parseCheckin, saveCheckin } from "@/lib/dates/checkin";

const PLAN = "5526a268-0000-4000-8000-000000000001";

describe("parseCheckin", () => {
  it("accepts a plan id with safe or help", () => {
    expect(parseCheckin({ planId: PLAN, answer: "safe" })).toEqual({
      planId: PLAN,
      answer: "safe",
    });
    expect(parseCheckin({ planId: PLAN, answer: "help" })).toEqual({
      planId: PLAN,
      answer: "help",
    });
  });
  it("rejects anything else", () => {
    expect(parseCheckin({ planId: "nope", answer: "safe" })).toBeNull();
    expect(parseCheckin({ planId: PLAN, answer: "maybe" })).toBeNull();
    expect(parseCheckin(null)).toBeNull();
    expect(parseCheckin("safe")).toBeNull();
  });
});

describe("saveCheckin", () => {
  it("posts JSON to the fixed check-in address (works from an older open copy of the app)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await expect(saveCheckin(PLAN, "safe", fetchMock)).resolves.toEqual({ ok: true });
    expect(CHECKIN_URL).toBe("/api/checkin");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(CHECKIN_URL);
    expect(init.method).toBe("POST");
    expect(init.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ planId: PLAN, answer: "safe" });
  });
  it("reports a failed save instead of pretending", async () => {
    const bad = vi.fn().mockResolvedValue(new Response("{}", { status: 500 }));
    await expect(saveCheckin(PLAN, "safe", bad)).resolves.toEqual({});
    const offline = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(saveCheckin(PLAN, "safe", offline)).resolves.toEqual({});
  });
});
