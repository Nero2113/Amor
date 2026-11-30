import { describe, expect, it } from "vitest";
import { openers } from "@/lib/chats/openers";

const prompts = [
  {
    question: "My perfect Lagos Saturday looks like…",
    answer: "Beach in the morning, owambe at night.",
  },
  { question: "Jollof, fried rice or ofada?", answer: "Party jollof. No contest." },
];

describe("suggested openers", () => {
  it("offers 3, built from their prompts, voice intro and area", () => {
    const list = openers({ name: "Chioma", area: "Yaba", sameArea: true, hasVoice: true, prompts });
    expect(list).toHaveLength(3);
    expect(list[0]).toContain("Beach in the morning, owambe at night.");
    expect(list.some((o) => o.includes("voice intro"))).toBe(true);
    expect(list.some((o) => o.includes("Yaba"))).toBe(true);
    expect(list.join(" ")).not.toMatch(/[{}]/);
  });

  it("always has at least one, even with nothing to go on", () => {
    expect(openers({ name: "Ngozi", sameArea: false, hasVoice: false, prompts: [] })).toEqual([
      "Hi Ngozi! How's your week going?",
    ]);
  });

  it("shortens a long answer at a word", () => {
    const long =
      "I would spend the whole day at the beach then go to a big owambe with all my cousins and aunties";
    const [first] = openers({
      name: "Tolu",
      sameArea: false,
      hasVoice: false,
      prompts: [{ question: "Q?", answer: long }],
    });
    expect(first).toContain("I would spend the whole day at the…");
    expect(first).not.toContain("cousins");
  });
});
