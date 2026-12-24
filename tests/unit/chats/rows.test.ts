import { describe, expect, it } from "vitest";
import { toMessage, type MessageRow } from "@/lib/chats/rows";

const base: MessageRow = {
  id: "m1",
  sender: "me",
  kind: "text",
  body: "Hi",
  voice_path: null,
  voice_seconds: null,
  flags: [],
  created_at: "2026-12-22T10:00:00Z",
  media_path: null,
  media_width: null,
  media_height: null,
  media_seconds: null,
  reply_to: null,
  deleted_at: null,
  date_plan_id: null,
  date_event: null,
  quote_question: null,
  quote_answer: null,
};

describe("a stored message as the chat shows it", () => {
  it("a photo with its link and shape, replying to another message", () => {
    const m = toMessage(
      {
        ...base,
        kind: "photo",
        body: "Look",
        media_path: "c/p.webp",
        media_width: 800,
        media_height: 1000,
        reply_to: "m0",
      },
      "me",
      { media: "https://signed/p" },
    );
    expect(m).toMatchObject({
      kind: "photo",
      mine: true,
      body: "Look",
      mediaUrl: "https://signed/p",
      width: 800,
      height: 1000,
      replyTo: "m0",
    });
  });
  it("a video keeps its length", () => {
    expect(
      toMessage({ ...base, kind: "video", media_path: "c/v.mp4", media_seconds: 12 }, "you", {
        media: "u",
      }),
    ).toMatchObject({
      kind: "video",
      mine: false,
      seconds: 12,
    });
  });
  it("a message deleted for everyone shows as deleted, with nothing left in it", () => {
    const m = toMessage({ ...base, body: null, deleted_at: "2026-12-22T10:05:00Z" }, "me");
    expect(m.deleted).toBe(true);
    expect(m.body).toBeUndefined();
  });
  it("a date card carries its step", () => {
    expect(
      toMessage(
        { ...base, kind: "date", body: "✅ Date set", date_plan_id: "p1", date_event: "set" },
        "me",
      ),
    ).toMatchObject({
      kind: "date",
      dateEvent: "set",
      datePlanId: "p1",
    });
  });
  it("a reply to their prompt carries the prompt it answers", () => {
    expect(
      toMessage(
        { ...base, quote_question: "My toxic trait is…", quote_answer: "Suya at midnight" },
        "me",
      ).promptQuote,
    ).toEqual({ question: "My toxic trait is…", answer: "Suya at midnight" });
  });
  it("safety tips only on messages you received", () => {
    expect(toMessage({ ...base, flags: ["money"] }, "me").flags).toEqual([]);
    expect(toMessage({ ...base, flags: ["money"] }, "you").flags).toEqual(["money"]);
  });
});
