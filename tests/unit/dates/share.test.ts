import { describe, expect, it } from "vitest";
import { directionsLink, shareText, whatsappLink } from "@/lib/dates/share";

const date = {
  otherFirstName: "Chioma",
  spotName: "Elegushi Beach",
  address: "Elegushi Beach Rd",
  area: "Lekki Phase 1",
  startsAt: "2026-12-05T13:00:00Z", // Sat 2:00pm Lagos
  endsAt: "2026-12-05T15:00:00Z", // 4:00pm
};

describe("Tell a friend", () => {
  const text = shareText(date);
  it("says who, where and when, with the match's first name only", () => {
    expect(text).toContain("Chioma");
    expect(text).toContain("Elegushi Beach");
    expect(text).toContain("Elegushi Beach Rd");
    expect(text).toContain("Sat 5 Dec, 2:00pm");
    expect(text).toContain("4:00pm");
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/); // no ids
  });
  it("asks the friend to check in 30 minutes after the end", () => {
    expect(text).toContain("4:30pm");
    expect(text).toMatch(/check on me/i);
  });
  it("opens WhatsApp with the text ready (nothing is sent until you press send)", () => {
    const link = whatsappLink(text);
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link.slice("https://wa.me/?text=".length))).toBe(text);
  });
  it("directions go to the spot's own position", () => {
    expect(directionsLink(6.435, 3.474)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=6.435%2C3.474",
    );
  });
});
