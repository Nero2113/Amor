import { describe, expect, it } from "vitest";
import { normalizeEmail } from "@/lib/auth/email";

describe("normalizeEmail", () => {
  it("trims and lower-cases", () =>
    expect(normalizeEmail(" Ada@Test.Amor ")).toBe("ada@test.amor"));
});
