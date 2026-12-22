import { describe, expect, it } from "vitest";
import { cleanCode } from "@/lib/auth/code";

describe("sign-in codes (6 digits today, 8 once the live setting changes)", () => {
  it("accepts 6 or 8 digits, ignoring spaces", () => {
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode("1234 5678")).toBe("12345678");
  });
  it("refuses anything else", () => {
    for (const bad of ["12345", "1234567", "123456789", "12345a", "", "' OR 1=1"])
      expect(cleanCode(bad)).toBeNull();
  });
});
