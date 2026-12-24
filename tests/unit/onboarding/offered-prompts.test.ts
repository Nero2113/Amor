import { describe, expect, it } from "vitest";
import { offeredPrompts } from "@/lib/onboarding/prompts";

const P = (id: number, active = true, city_scope: string | null = null) => ({
  id,
  text: `Prompt ${id}`,
  active,
  city_scope,
});

describe("which prompts a member can pick", () => {
  it("offers active prompts, and their own city's only", () => {
    const list = [P(1), P(2, true, "abuja"), P(3, true, "lagos")];
    expect(offeredPrompts(list, [], "lagos").map((p) => p.id)).toEqual([1, 3]);
  });
  it("hides retired prompts from new choices", () => {
    expect(offeredPrompts([P(1), P(2, false)], [], "lagos").map((p) => p.id)).toEqual([1]);
  });
  it("keeps a retired or other-city prompt someone already answered, so editing never loses it", () => {
    const list = [P(1), P(2, false), P(3, true, "abuja")];
    expect(offeredPrompts(list, [2, 3], "lagos").map((p) => p.id)).toEqual([1, 2, 3]);
  });
  it("returns only id and text", () => {
    expect(offeredPrompts([P(1)], [], "lagos")).toEqual([{ id: 1, text: "Prompt 1" }]);
  });
});

describe("own questions", () => {
  it("are never offered in the list, not even your own (yours comes back as your question)", () => {
    const list = [
      { id: 1, text: "Prompt 1", active: true, city_scope: null, owner: null },
      { id: 2, text: "Ada's own", active: false, city_scope: null, owner: "ada" },
    ];
    expect(offeredPrompts(list, [2], "lagos").map((p) => p.id)).toEqual([1]);
  });
});
