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
});
