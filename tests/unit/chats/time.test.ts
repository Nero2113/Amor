import { describe, expect, it } from "vitest";
import { timeLeft } from "@/lib/chats/time";

const now = new Date("2026-12-10T12:00:00Z");
describe("time left to say hi", () => {
  it("days and hours", () => expect(timeLeft("2026-12-12T17:30:00Z", now)).toBe("2d 5h left"));
  it("hours and minutes", () => expect(timeLeft("2026-12-10T17:20:00Z", now)).toBe("5h 20m left"));
  it("minutes", () => expect(timeLeft("2026-12-10T12:12:30Z", now)).toBe("12m left"));
  it("nothing once it's over", () => expect(timeLeft("2026-12-10T11:00:00Z", now)).toBe(""));
});
