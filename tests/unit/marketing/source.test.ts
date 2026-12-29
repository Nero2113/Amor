import { describe, expect, it } from "vitest";
import { sourceFrom } from "@/lib/marketing/source";

const q = (s: string) => new URLSearchParams(s);

describe("sign-up source tags", () => {
  it("reads Amor's own ?from= tag", () => {
    expect(sourceFrom(q("from=tiktok-ep3"))).toBe("tiktok-ep3");
  });
  it("falls back to standard utm tags, joining source and campaign", () => {
    expect(sourceFrom(q("utm_source=instagram"))).toBe("instagram");
    expect(sourceFrom(q("utm_source=Instagram&utm_campaign=Detty December"))).toBe(
      "instagram-detty-december",
    );
  });
  it("prefers ?from= when both are present", () => {
    expect(sourceFrom(q("from=x-thread&utm_source=instagram"))).toBe("x-thread");
  });
  it("cleans tags into a safe, short, lowercase form", () => {
    expect(sourceFrom(q("from=  TikTok EP#3!! "))).toBe("tiktok-ep-3");
    expect(sourceFrom(q("from=" + "a".repeat(100)))?.length).toBe(64);
    expect(sourceFrom(q("from=campus.unilag_flyer"))).toBe("campus.unilag_flyer");
  });
  it("ignores empty or missing tags", () => {
    expect(sourceFrom(q(""))).toBeNull();
    expect(sourceFrom(q("from="))).toBeNull();
    expect(sourceFrom(q("from=%20%21%21"))).toBeNull();
    expect(sourceFrom(q("next=/discover"))).toBeNull();
  });
});
