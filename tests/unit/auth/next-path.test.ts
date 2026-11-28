import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/next-path";

describe("safeNextPath (where to go after signing in)", () => {
  it.each([
    ["/likes", "/likes"],
    ["/chats?with=abc", "/chats?with=abc"],
    ["/profile#photos", "/profile#photos"],
  ])("keeps the app page the person asked for: %s", (raw, want) => {
    expect(safeNextPath(raw)).toBe(want);
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["likes"], // not an absolute path
    ["https://evil.example/steal"], // another site
    ["//evil.example"], // protocol-relative: another site
    ["/\\evil.example"], // browsers treat \ like /
    ["\\\\evil.example"],
    ["/%2F%2Fevil.example"], // encoded slashes
    ["javascript:alert(1)"],
    ["/\tjavascript:alert(1)"],
    ["/sign-in"], // would loop back to sign-in
    ["/sign-in/code?next=/likes"],
    ["/app/discover"], // the internal folder name is never a public address
  ])("falls back to Discover for anything unsafe or odd: %s", (raw) => {
    expect(safeNextPath(raw)).toBe("/discover");
  });

  it("allows a custom fallback", () => {
    expect(safeNextPath("//evil.example", "/profile")).toBe("/profile");
  });
});
