import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { decisionPush } from "@/lib/studio/notice";

const P = app.push.organiser;

describe("organiser decision push", () => {
  it("approved: welcome, opens Studio", () => {
    expect(decisionPush("approved", null)).toEqual({
      title: P.approvedTitle,
      body: P.approvedBody,
      url: "/studio",
    });
  });
  it("declined: says why", () => {
    expect(decisionPush("declined", "We couldn't check your page")).toEqual({
      title: P.declinedTitle,
      body: "We couldn't check your page",
      url: "/studio",
    });
  });
  it("removed: says why", () => {
    expect(decisionPush("removed", "Fake events").body).toBe("Fake events");
    expect(decisionPush("removed", "Fake events").title).toBe(P.removedTitle);
  });
});
