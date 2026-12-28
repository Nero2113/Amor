import { describe, expect, it } from "vitest";
import { chatClock } from "@/lib/chats/clock";

describe("chat times (Lagos, 24-hour like WhatsApp)", () => {
  it("just after midnight reads 00:42, not 0:42", () => {
    expect(chatClock("2026-12-28T23:42:00Z")).toBe("00:42"); // 00:42 in Lagos (UTC+1)
  });
  it("afternoon", () => {
    expect(chatClock("2026-12-28T12:05:00Z")).toBe("13:05");
  });
});
