import { describe, expect, it } from "vitest";
import { dayLabel, groupByDay, preview, tickFor } from "@/lib/chats/thread";
import type { ChatMessage } from "@/lib/chats/types";

const msg = (over: Partial<ChatMessage>): ChatMessage => ({
  id: "m",
  mine: true,
  kind: "text",
  body: "Hi",
  flags: [],
  at: "2026-12-22T10:00:00Z",
  ...over,
});
const now = new Date("2026-12-22T15:00:00Z"); // Tue 22 Dec, Lagos afternoon

describe("day separators (Lagos time)", () => {
  it("Today, Yesterday, then the day and date", () => {
    expect(dayLabel("2026-12-22T08:00:00Z", now)).toBe("Today");
    expect(dayLabel("2026-12-21T20:00:00Z", now)).toBe("Yesterday");
    expect(dayLabel("2026-12-18T12:00:00Z", now)).toBe("Fri 18 Dec");
  });
  it("uses Lagos midnight, not the server's", () => {
    // 23:30 UTC on the 21st is 00:30 on the 22nd in Lagos: today.
    expect(dayLabel("2026-12-21T23:30:00Z", now)).toBe("Today");
  });
  it("groups messages under their day, oldest first", () => {
    const groups = groupByDay(
      [
        msg({ id: "a", at: "2026-12-21T09:00:00Z" }),
        msg({ id: "b", at: "2026-12-22T09:00:00Z" }),
        msg({ id: "c", at: "2026-12-22T10:00:00Z" }),
      ],
      now,
    );
    expect(groups.map((g) => [g.label, g.messages.map((m) => m.id)])).toEqual([
      ["Yesterday", ["a"]],
      ["Today", ["b", "c"]],
    ]);
  });
});

describe("ticks on your messages", () => {
  const at = "2026-12-22T10:00:00Z";
  it("✓ sent, ✓✓ delivered, blue ✓✓ read", () => {
    expect(tickFor(msg({ at }), { deliveredUpTo: null, readUpTo: null })).toBe("sent");
    expect(tickFor(msg({ at }), { deliveredUpTo: "2026-12-22T10:01:00Z", readUpTo: null })).toBe(
      "delivered",
    );
    expect(
      tickFor(msg({ at }), {
        deliveredUpTo: "2026-12-22T10:01:00Z",
        readUpTo: "2026-12-22T10:02:00Z",
      }),
    ).toBe("read");
  });
  it("a message sent after they last looked is only delivered", () => {
    expect(
      tickFor(msg({ at }), {
        deliveredUpTo: "2026-12-22T10:05:00Z",
        readUpTo: "2026-12-22T09:00:00Z",
      }),
    ).toBe("delivered");
  });
  it("none on their messages or date cards", () => {
    expect(tickFor(msg({ mine: false }), { deliveredUpTo: null, readUpTo: null })).toBeNull();
    expect(tickFor(msg({ kind: "date" }), { deliveredUpTo: null, readUpTo: null })).toBeNull();
  });
});

describe("one-line previews", () => {
  it("text, photo, video, voice, date, deleted", () => {
    expect(preview(msg({ body: "Suya tonight?" }))).toBe("Suya tonight?");
    expect(preview(msg({ kind: "photo", body: undefined }))).toBe("📷 Photo");
    expect(preview(msg({ kind: "photo", body: "Look" }))).toBe("📷 Look");
    expect(preview(msg({ kind: "video", body: undefined }))).toBe("🎥 Video");
    expect(preview(msg({ kind: "voice", body: undefined, seconds: 7 }))).toBe(
      "🎤 Voice note (0:07)",
    );
    expect(preview(msg({ kind: "date", body: "✅ Date set: Terra Kulture" }))).toBe(
      "✅ Date set: Terra Kulture",
    );
    expect(preview(msg({ deleted: true, body: undefined }))).toBe("This message was deleted");
  });
  it("long text is cut short", () => {
    expect(preview(msg({ body: "x".repeat(120) })).length).toBeLessThanOrEqual(80);
  });
});

describe("the chat list's last-message line", () => {
  it("names photos, videos and voice notes, shows date cards, and deleted messages", async () => {
    const { listPreview } = await import("@/lib/chats/thread");
    expect(listPreview({ kind: "photo" })).toBe("📷 Photo");
    expect(listPreview({ kind: "video", body: "Look!" })).toBe("🎥 Look!");
    expect(listPreview({ kind: "voice" })).toMatch(/^🎙/);
    expect(listPreview({ kind: "date", body: "✅ Date set: Terra Kulture" })).toBe(
      "✅ Date set: Terra Kulture",
    );
    expect(listPreview({ kind: "text", body: "Hi" })).toBe("Hi");
    expect(listPreview({ kind: "text" })).toBe("This message was deleted");
    // A photo or video deleted for everyone isn't "📷 Photo" any more.
    expect(listPreview({ kind: "photo", deleted: true })).toBe("This message was deleted");
    expect(listPreview({ kind: "video", deleted: true })).toBe("This message was deleted");
  });
});

describe("where a match leads", () => {
  it("straight into the new chat, ready to reply to a prompt", async () => {
    const { matchChatPath } = await import("@/lib/chats/thread");
    expect(matchChatPath("11111111-1111-4111-8111-111111111111")).toBe(
      "/chats/11111111-1111-4111-8111-111111111111?start=1",
    );
  });
});
