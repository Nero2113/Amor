import { describe, expect, it } from "vitest";
import { STEPS, currentStep, nextStep, canOpen } from "@/lib/onboarding/steps";
import { isSkippable, missingParts } from "@/lib/onboarding/steps";

describe("onboarding steps", () => {
  it("has the 10 approved steps in order", () => {
    expect(STEPS).toEqual([
      "consent",
      "about",
      "area",
      "verify",
      "photos",
      "prompts",
      "tastes",
      "values",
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
    expect(nextStep("tastes")).toBe("values");
    expect(nextStep("values")).toBe("voice");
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

describe("when finishing is refused", () => {
  it("sends people to the step that fixes it", async () => {
    const { stepToFix } = await import("@/lib/onboarding/steps");
    expect(stepToFix("pick at least 3 things you love before finishing onboarding")).toBe("tastes");
    expect(stepToFix("answer 3 prompts before finishing onboarding")).toBe("prompts");
    expect(stepToFix("add at least 2 photos before finishing onboarding")).toBe("photos");
    expect(stepToFix("put a photo in frame 1 (your main photo) before finishing onboarding")).toBe(
      "photos",
    );
    expect(stepToFix("agree to the Terms and Privacy policy before finishing onboarding")).toBe(
      "consent",
    );
    expect(stepToFix("something else")).toBeNull();
  });
});

describe("skippable steps", () => {
  it("only the bare minimum is required: consent, about you, city and photos", () => {
    for (const s of ["consent", "about", "area", "photos", "review"] as const)
      expect(isSkippable(s)).toBe(false);
  });
  it("everything else can be skipped and added later from Edit profile", () => {
    for (const s of ["verify", "prompts", "tastes", "values", "voice"] as const)
      expect(isSkippable(s)).toBe(true);
  });
});

describe("what's missing from a profile", () => {
  it("lists the skipped parts, in order (not verification, which isn't open yet)", () => {
    expect(missingParts({ prompts: 0, loves: 2, values: 5, voice: false })).toEqual([
      "prompts",
      "tastes",
      "voice",
    ]);
  });
  it("is empty for a complete profile", () => {
    expect(missingParts({ prompts: 3, loves: 3, values: 5, voice: true })).toEqual([]);
  });
});
