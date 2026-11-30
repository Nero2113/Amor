import { describe, expect, it } from "vitest";
import { STEPS, currentStep, nextStep, canOpen } from "@/lib/onboarding/steps";

describe("onboarding steps", () => {
  it("has the 9 approved steps in order", () => {
    expect(STEPS).toEqual([
      "consent",
      "about",
      "area",
      "verify",
      "photos",
      "prompts",
      "tastes",
      "voice",
      "review",
    ]);
  });

  it("starts with consent, then about you once consent is given", () => {
    expect(currentStep({ consented: false, profile: null })).toBe("consent");
    expect(currentStep({ consented: true, profile: null })).toBe("about");
  });

  it("resumes where the person left off", () => {
    expect(
      currentStep({
        consented: true,
        profile: { onboarding_step: "prompts", status: "onboarding" },
      }),
    ).toBe("prompts");
  });

  it("treats a finished profile as done", () => {
    expect(
      currentStep({ consented: true, profile: { onboarding_step: "review", status: "active" } }),
    ).toBe("done");
  });

  it("ignores an unknown saved step and falls back to the area step", () => {
    expect(
      currentStep({
        consented: true,
        profile: { onboarding_step: "nonsense", status: "onboarding" },
      }),
    ).toBe("area");
  });

  it("moves forward one step at a time", () => {
    expect(nextStep("consent")).toBe("about");
    expect(nextStep("voice")).toBe("review");
    expect(nextStep("prompts")).toBe("tastes");
    expect(nextStep("tastes")).toBe("voice");
    expect(nextStep("review")).toBe("done");
  });

  it("lets people go back to earlier steps but not skip ahead", () => {
    expect(canOpen("about", "prompts")).toBe(true);
    expect(canOpen("prompts", "prompts")).toBe(true);
    expect(canOpen("review", "prompts")).toBe(false);
    expect(canOpen("consent", "done")).toBe(true);
  });

  it("a finished profile is finished, whatever else is missing (never sent back to step 1)", () => {
    expect(
      currentStep({ consented: false, profile: { onboarding_step: "area", status: "active" } }),
    ).toBe("done");
    expect(
      currentStep({ consented: false, profile: { onboarding_step: "area", status: "paused" } }),
    ).toBe("done");
  });
});
