import { describe, expect, it } from "vitest";
import { cleanCode } from "@/lib/auth/code";

describe("sign-in codes (6 digits)", () => {
  it("accepts 6 digits, ignoring spaces", () => {
    expect(cleanCode("123 456")).toBe("123456");
  });
  it("refuses anything else", () => {
    for (const bad of ["12345", "1234567", "12345678", "12345a", "", "' OR 1=1"])
      expect(cleanCode(bad)).toBeNull();
  });
});
