import { describe, expect, it } from "vitest";
import { boldParts } from "@/lib/site/bold";

describe("**bold** in legal text", () => {
  it("splits text into plain and bold parts", () => {
    expect(boldParts("We use **your email** to sign you in.")).toEqual([
      { text: "We use ", bold: false },
      { text: "your email", bold: true },
      { text: " to sign you in.", bold: false },
    ]);
  });
  it("leaves text without markers alone, and a lone ** as text", () => {
    expect(boldParts("Plain")).toEqual([{ text: "Plain", bold: false }]);
    expect(boldParts("a ** b")).toEqual([{ text: "a ** b", bold: false }]);
  });
});
