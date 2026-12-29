import { describe, expect, it } from "vitest";
import { backFor } from "@/lib/routing/back";

describe("where the back arrow leads", () => {
  it("the main tabs have none", () => {
    for (const tab of ["/discover", "/likes", "/dates", "/chats", "/profile"])
      expect(backFor(tab)).toBeNull();
  });
  it("inner pages go up a level", () => {
    expect(backFor("/profile/edit")).toBe("/profile");
    expect(backFor("/settings/purchases")).toBe("/settings");
    expect(backFor("/discover/sample")).toBe("/discover");
  });
  it("some go somewhere friendlier than their parent", () => {
    expect(backFor("/settings")).toBe("/profile");
    expect(backFor("/events")).toBe("/dates");
    expect(backFor("/check-in")).toBe("/events");
  });
  it("each Edit profile section goes back to Edit profile", () => {
    for (const s of ["photos", "prompts", "voice", "traits", "values", "tastes"])
      expect(backFor(`/profile/${s}`)).toBe("/profile/edit");
  });
  it("ignores a trailing slash and the query", () => {
    expect(backFor("/profile/traits/")).toBe("/profile/edit");
    expect(backFor("/profile/traits?from=discover")).toBe("/profile/edit");
  });
});
