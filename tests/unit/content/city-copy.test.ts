import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { cityText, emergencyNumbers } from "@/lib/cities/copy";

// What Lagos members saw before Phase 7B: the city-aware copy must render exactly this for Lagos.
const LAGOS_BEFORE: [string, string][] = [
  [
    app.onboarding.steps.voice.tips,
    "Tip: say your name, what you're into, and your perfect Lagos weekend.",
  ],
  [
    app.discover.filters.closeness,
    "People close to you come up more often. Everyone in Lagos can still appear.",
  ],
  [app.events.link, "Events in Lagos"],
  [
    app.events.lead,
    "Lagos events from organisers on Amor. Going? Check in with the event's code when you're there.",
  ],
  [app.settings.events.body, "Lagos events from organisers on Amor."],
  [app.settings.organise.body, "Organisers put Lagos events on Amor. Apply, and we'll review it."],
];

describe("city-aware copy", () => {
  it("reads exactly as before for Lagos members", () => {
    for (const [template, before] of LAGOS_BEFORE) expect(cityText(template, "Lagos")).toBe(before);
  });
  it("names Abuja and Port Harcourt for their members, with nothing left to fill", () => {
    for (const [template] of LAGOS_BEFORE) {
      for (const city of ["Abuja", "Port Harcourt"]) {
        const text = cityText(template, city);
        expect(text).toContain(city);
        expect(text).not.toContain("Lagos");
        expect(text).not.toMatch(/[{}]/);
      }
    }
  });
  it("shows the Lagos State number only to Lagos members; everyone gets 112", () => {
    expect(emergencyNumbers("lagos").map(([n]) => n)).toEqual(["112", "767"]);
    expect(emergencyNumbers("abuja").map(([n]) => n)).toEqual(["112"]);
    expect(emergencyNumbers("port-harcourt").map(([n]) => n)).toEqual(["112"]);
  });
});
