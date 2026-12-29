import { describe, expect, it } from "vitest";
import { isChatIncoming, mediaBucket } from "@/lib/chats/media";

const chat = "11111111-1111-4111-8111-111111111111";
const id = "22222222-2222-4222-8222-222222222222";

describe("chat video uploads", () => {
  it("are only picked up from that chat's incoming folder", () => {
    expect(isChatIncoming(chat, `${chat}/incoming/${id}`)).toBe(true);
    expect(isChatIncoming(chat, `33333333-3333-4333-8333-333333333333/incoming/${id}`)).toBe(false);
    expect(isChatIncoming(chat, `${chat}/${id}.mp4`)).toBe(false);
    expect(isChatIncoming(chat, `${chat}/incoming/../${id}`)).toBe(false);
  });
});

describe("where a chat file lives", () => {
  it("photos and videos in chat-media, voice notes in chat-voice", () => {
    expect(mediaBucket(`${chat}/${id}.webp`)).toBe("chat-media");
    expect(mediaBucket(`${chat}/${id}.mp4`)).toBe("chat-media");
    expect(mediaBucket(`${chat}/${id}.mov`)).toBe("chat-media");
    expect(mediaBucket(`${chat}/${id}.webm`)).toBe("chat-voice");
    expect(mediaBucket(`${chat}/${id}.m4a`)).toBe("chat-voice");
  });
});
