import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { validateAbout, validatePrompts, validateCity } from "@/lib/onboarding/validate";

const today = new Date("2026-11-29T12:00:00Z");
const ok = { firstName: "Temi", dob: "1999-03-14", gender: "woman", interestedIn: "men" };

describe("about you", () => {
  it("accepts a valid adult and maps choices to the database values", () => {
    expect(validateAbout(ok, today)).toEqual({
      ok: true,
      value: { first_name: "Temi", dob: "1999-03-14", gender: "woman", interested_in: ["men"] },
    });
  });

  it("maps 'Everyone' to both", () => {
    const r = validateAbout({ ...ok, interestedIn: "everyone" }, today);
    expect(r.ok && r.value.interested_in).toEqual(["men", "women"]);
  });

  it("trims the name and rejects empty or very long names", () => {
    const r = validateAbout({ ...ok, firstName: "  Temi  " }, today);
    expect(r.ok && r.value.first_name).toBe("Temi");
    expect(validateAbout({ ...ok, firstName: "   " }, today).ok).toBe(false);
    expect(validateAbout({ ...ok, firstName: "x".repeat(41) }, today).ok).toBe(false);
  });

  it("blocks under-18s with the approved message", () => {
    const r = validateAbout({ ...ok, dob: "2008-11-30" }, today); // turns 18 tomorrow
    expect(r).toEqual({ ok: false, errors: { dob: app.onboarding.steps.about.dobError } });
    expect(validateAbout({ ...ok, dob: "2008-11-29" }, today).ok).toBe(true); // 18 today
  });

  it("rejects impossible dates and unknown choices", () => {
    expect(validateAbout({ ...ok, dob: "1999-02-30" }, today).ok).toBe(false);
    expect(validateAbout({ ...ok, dob: "1890-01-01" }, today).ok).toBe(false);
    expect(validateAbout({ ...ok, gender: "robot" }, today).ok).toBe(false);
    expect(validateAbout({ ...ok, interestedIn: "" }, today).ok).toBe(false);
  });
});

describe("prompts", () => {
  const three = [
    { promptId: 1, answer: "Suya in Yaba" },
    { promptId: 3, answer: "Party jollof" },
    { promptId: 7, answer: "Words of affirmation" },
  ];
  it("needs exactly 3 different prompts with answers up to 300 characters", () => {
    expect(validatePrompts(three)).toEqual({
      ok: true,
      value: three.map((t, i) => ({ position: i + 1, prompt_id: t.promptId, answer: t.answer })),
    });
    expect(validatePrompts(three.slice(0, 2)).ok).toBe(false);
    expect(validatePrompts([three[0]!, three[0]!, three[1]!]).ok).toBe(false);
    expect(validatePrompts([{ ...three[0]!, answer: " " }, three[1]!, three[2]!]).ok).toBe(false);
    expect(
      validatePrompts([{ ...three[0]!, answer: "x".repeat(301) }, three[1]!, three[2]!]).ok,
    ).toBe(false);
  });
});

describe("own prompts", () => {
  const listed = [
    { promptId: 3, answer: "Party jollof" },
    { promptId: 7, answer: "Words of affirmation" },
  ];
  it("one of the 3 can be a question you wrote (10 to 80 characters)", () => {
    const r = validatePrompts([
      { ownQuestion: "  Best place for small chops? ", answer: "Ikeja" },
      ...listed,
    ]);
    expect(r).toEqual({
      ok: true,
      value: [
        { position: 1, own_question: "Best place for small chops?", answer: "Ikeja" },
        { position: 2, prompt_id: 3, answer: "Party jollof" },
        { position: 3, prompt_id: 7, answer: "Words of affirmation" },
      ],
    });
  });
  it("only one, and the right length", () => {
    const own = { ownQuestion: "Best place for small chops?", answer: "Ikeja" };
    expect(
      validatePrompts([own, { ...own, ownQuestion: "Favourite Nollywood movie ever?" }, listed[0]!])
        .ok,
    ).toBe(false);
    expect(validatePrompts([{ ...own, ownQuestion: "Too short" }, ...listed]).ok).toBe(false);
    expect(validatePrompts([{ ...own, ownQuestion: "x".repeat(81) }, ...listed]).ok).toBe(false);
  });
  it("no links, phone numbers or money in a question", () => {
    for (const q of [
      "Follow me on www.example.com?",
      "Call me on 08031234567 ok?",
      "Can you send me 5k for transport?",
    ])
      expect(validatePrompts([{ ownQuestion: q, answer: "Hi" }, ...listed]).ok).toBe(false);
  });
});

describe("waitlist city", () => {
  it("accepts a real city name", () => {
    expect(validateCity("  Ibadan ")).toEqual({ ok: true, value: "Ibadan" });
    expect(validateCity("I").ok).toBe(false);
  });

  it("refuses a prompt that wasn't chosen (an empty choice arrives as 0)", () => {
    const answers = [
      { promptId: 0, answer: "Suya." },
      { promptId: 2, answer: "Jollof." },
      { promptId: 3, answer: "Words." },
    ];
    expect(validatePrompts(answers)).toEqual({
      ok: false,
      errors: { prompts: "Choose a prompt for each answer." },
    });
  });
});
