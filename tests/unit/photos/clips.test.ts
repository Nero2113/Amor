import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { clipSlotError, isIncomingPath } from "@/lib/photos/clips";

const P = app.onboarding.steps.photos;
const uid = "11111111-1111-4111-8111-111111111111";

describe("where a clip can go", () => {
  it("any frame but the main photo", () => {
    expect(clipSlotError(1, [])).toBe(P.clipNotMain);
    expect(clipSlotError(2, [])).toBeUndefined();
    expect(clipSlotError(6, [])).toBeUndefined();
    expect(clipSlotError(7, [])).toBe(P.clipNotMain);
  });
  it("up to 2 clips, but replacing one of them is fine", () => {
    const two = [
      { position: 2, kind: "video" },
      { position: 3, kind: "video" },
    ];
    expect(clipSlotError(4, two)).toBe(P.clipLimit);
    expect(clipSlotError(3, two)).toBeUndefined();
    expect(
      clipSlotError(4, [
        { position: 2, kind: "video" },
        { position: 3, kind: "photo" },
      ]),
    ).toBeUndefined();
  });
});

describe("which uploaded file the server will pick up", () => {
  it("only a file in the member's own incoming folder", () => {
    const id = "22222222-2222-4222-8222-222222222222";
    expect(isIncomingPath(uid, `${uid}/incoming/${id}`)).toBe(true);
    expect(isIncomingPath(uid, `33333333-3333-4333-8333-333333333333/incoming/${id}`)).toBe(false);
    expect(isIncomingPath(uid, `${uid}/${id}.webp`)).toBe(false);
    expect(isIncomingPath(uid, `${uid}/incoming/../x`)).toBe(false);
  });
});
