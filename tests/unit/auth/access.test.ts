import { describe, expect, it } from "vitest";
import { appAccess } from "@/lib/auth/access";

const out = { signedIn: false };
const inn = { signedIn: true };

describe("appAccess (who can open which app page)", () => {
  it.each(["/discover", "/likes", "/chats", "/profile", "/settings", "/onboarding/about-you"])(
    "sends signed-out visitors from %s to sign-in, remembering where they were going",
    (path) => {
      expect(appAccess({ ...out, path, search: "" })).toEqual({
        redirect: `/sign-in?next=${encodeURIComponent(path)}`,
      });
    },
  );

  it("keeps the query string in the remembered page", () => {
    expect(appAccess({ ...out, path: "/chats", search: "?with=abc" })).toEqual({
      redirect: `/sign-in?next=${encodeURIComponent("/chats?with=abc")}`,
    });
  });

  it.each(["/", "/sign-in", "/design", "/manifest.webmanifest"])(
    "lets signed-out visitors open %s",
    (path) => {
      expect(appAccess({ ...out, path, search: "" })).toBe("allow");
    },
  );

  it("lets anyone open a Pay for me link: signed out, signed in, or mid sign-up", () => {
    const path = `/pay/${"a".repeat(64)}`;
    expect(appAccess({ ...out, path, search: "?paid=1" })).toBe("allow");
    expect(appAccess({ ...inn, path, search: "" })).toBe("allow");
    expect(appAccess({ ...inn, onboarded: false, path, search: "" })).toBe("allow");
  });

  it("does not treat look-alike paths as protected (/discovery is not /discover)", () => {
    expect(appAccess({ ...out, path: "/discovery", search: "" })).toBe("allow");
  });

  it.each(["/discover", "/likes", "/settings"])("lets signed-in members open %s", (path) => {
    expect(appAccess({ ...inn, path, search: "" })).toBe("allow");
  });

  it("sends signed-in members past the welcome and sign-in screens", () => {
    expect(appAccess({ ...inn, path: "/", search: "" })).toEqual({ redirect: "/discover" });
    expect(appAccess({ ...inn, path: "/sign-in", search: "" })).toEqual({
      redirect: "/discover",
    });
    expect(appAccess({ ...inn, path: "/sign-in", search: "?next=%2Flikes" })).toEqual({
      redirect: "/likes",
    });
    expect(
      appAccess({ ...inn, path: "/sign-in/code", search: "?next=https%3A%2F%2Fevil.example" }),
    ).toEqual({ redirect: "/discover" });
  });

  it("sends people back to the email step if they open the code screen without one", () => {
    expect(appAccess({ ...out, path: "/sign-in/code", search: "" })).toEqual({
      redirect: "/sign-in",
    });
    expect(appAccess({ ...out, path: "/sign-in/code", search: "", codeSent: true })).toBe("allow");
  });

  describe("onboarding", () => {
    const newbie = { signedIn: true, onboarded: false };
    it.each(["/discover", "/likes", "/chats", "/profile", "/settings"])(
      "sends members who haven't finished onboarding from %s to onboarding",
      (path) => {
        expect(appAccess({ ...newbie, path, search: "" })).toEqual({ redirect: "/onboarding" });
      },
    );
    it("lets them into the onboarding steps", () => {
      expect(appAccess({ ...newbie, path: "/onboarding/about", search: "" })).toBe("allow");
      expect(appAccess({ ...newbie, path: "/onboarding", search: "" })).toBe("allow");
    });
    it("sends them from the welcome and sign-in screens straight to onboarding", () => {
      expect(appAccess({ ...newbie, path: "/", search: "" })).toEqual({ redirect: "/onboarding" });
      expect(appAccess({ ...newbie, path: "/sign-in", search: "?next=%2Flikes" })).toEqual({
        redirect: "/onboarding",
      });
    });
    it("sends members who have finished onboarding away from it", () => {
      expect(
        appAccess({ signedIn: true, onboarded: true, path: "/onboarding/review", search: "" }),
      ).toEqual({ redirect: "/discover" });
    });
  });

  describe("other members' profiles (/people/…)", () => {
    const id = "/people/3f0c1d2e-0000-4000-8000-000000000001";
    it("signed-out visitors are sent to sign in, then back to the profile", () => {
      expect(appAccess({ signedIn: false, path: id, search: "" })).toEqual({
        redirect: `/sign-in?next=${encodeURIComponent(id)}`,
      });
    });
    it("members still onboarding finish that first", () => {
      expect(appAccess({ signedIn: true, onboarded: false, path: id, search: "" })).toEqual({
        redirect: "/onboarding",
      });
    });
    it("members who have finished onboarding can open it", () => {
      expect(appAccess({ signedIn: true, onboarded: true, path: id, search: "" })).toBe("allow");
    });
  });

  describe("the session refresh route (/auth/refresh)", () => {
    // Finished members whose login token is older than their profile pass through here to
    // pick up a fresh token; it must never bounce them to onboarding or to sign-in itself.
    it("is open to members whose token still says they're onboarding", () => {
      expect(
        appAccess({
          signedIn: true,
          onboarded: false,
          path: "/auth/refresh",
          search: "?next=%2Fdiscover",
        }),
      ).toBe("allow");
    });
    it("is open to finished members too", () => {
      expect(
        appAccess({ signedIn: true, onboarded: true, path: "/auth/refresh", search: "" }),
      ).toBe("allow");
    });
  });
});

describe("moderation and account standing pages", () => {
  it.each(["/moderation", "/moderation/reports/x", "/banned", "/suspended"])(
    "need signing in: %s",
    (path) => {
      expect(appAccess({ path, search: "", signedIn: false })).toEqual({
        redirect: `/sign-in?next=${encodeURIComponent(path)}`,
      });
    },
  );
  it("staff without a dating profile can still open moderation", () => {
    expect(appAccess({ path: "/moderation", search: "", signedIn: true, onboarded: false })).toBe(
      "allow",
    );
  });
});

describe("events and organisers (Phase 6B)", () => {
  it("organisers need to be signed in but not to have a dating profile", () => {
    expect(appAccess({ ...out, path: "/organise", search: "" })).toEqual({
      redirect: `/sign-in?next=${encodeURIComponent("/organise")}`,
    });
    expect(appAccess({ ...inn, path: "/organise", search: "", onboarded: false })).toBe("allow");
    expect(appAccess({ ...inn, path: "/studio", search: "", onboarded: false })).toBe("allow");
    expect(appAccess({ ...out, path: "/studio", search: "" })).toEqual({
      redirect: `/sign-in?next=${encodeURIComponent("/studio")}`,
    });
    expect(appAccess({ ...inn, path: "/venues", search: "", onboarded: false })).toBe("allow");
    expect(appAccess({ ...out, path: "/venues", search: "" })).toEqual({
      redirect: `/sign-in?next=${encodeURIComponent("/venues")}`,
    });
  });
  it("What's on and check-in are for members with a finished profile", () => {
    expect(appAccess({ ...inn, path: "/events", search: "", onboarded: false })).toEqual({
      redirect: "/onboarding",
    });
    expect(appAccess({ ...inn, path: "/check-in", search: "", onboarded: false })).toEqual({
      redirect: "/onboarding",
    });
  });
  it("a poster's QR link survives signing in", () => {
    expect(appAccess({ ...out, path: "/check-in", search: "?code=AB12CD" })).toEqual({
      redirect: "/sign-in?next=%2Fcheck-in%3Fcode%3DAB12CD",
    });
  });
});

describe("Amor mixers (Phase 6C)", () => {
  it("mixer pages are for members with a finished profile", () => {
    expect(appAccess({ ...inn, path: "/mixers/abc", search: "", onboarded: false })).toEqual({
      redirect: "/onboarding",
    });
    expect(appAccess({ ...out, path: "/mixers/abc", search: "?paid=ref1" })).toEqual({
      redirect: "/sign-in?next=%2Fmixers%2Fabc%3Fpaid%3Dref1",
    });
  });
});

describe("Amor Plus (Phase 7A)", () => {
  it("the Plus page is for members with a finished profile, and survives signing in", () => {
    expect(appAccess({ ...inn, path: "/plus", search: "", onboarded: false })).toEqual({
      redirect: "/onboarding",
    });
    expect(appAccess({ ...out, path: "/plus", search: "?paid=amor_x" })).toEqual({
      redirect: "/sign-in?next=%2Fplus%3Fpaid%3Damor_x",
    });
  });
});
