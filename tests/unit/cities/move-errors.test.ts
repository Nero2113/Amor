import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { moveRequestError } from "@/lib/cities/move-errors";

const M = app.settings.move;

describe("moveRequestError", () => {
  it("explains a second open request", () =>
    expect(moveRequestError("23505")).toBe(M.alreadyAsked));
  it("asks for an area when the choice isn't valid", () =>
    expect(moveRequestError("23514")).toBe(M.needArea));
  it("falls back to a general message", () => expect(moveRequestError("XX000")).toBe(M.failed));
});
