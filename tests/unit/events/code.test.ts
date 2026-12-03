import { describe, expect, it } from "vitest";
import { normaliseCode } from "@/lib/events/code";

describe("normaliseCode", () => {
  it("tidies what people type: case, spaces and dashes", () => {
    expect(normaliseCode(" ab 12-cd ")).toBe("AB12CD");
    expect(normaliseCode("k7mq3p")).toBe("K7MQ3P");
  });
  it("keeps at most 6 characters and leaves checking to the server", () => {
    expect(normaliseCode("ABCDEFGH")).toBe("ABCDEF");
    expect(normaliseCode("O0I1")).toBe("O0I1");
  });
});
