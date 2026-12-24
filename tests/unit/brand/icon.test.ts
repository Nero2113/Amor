// @vitest-environment node
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const pixel = async (file: string, x: number, y: number) => {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
};

describe("the app icon is the heart pin", () => {
  it("is drawn from the pin in design/icon.svg", () => {
    expect(readFileSync("design/icon.svg", "utf8")).toContain('data-mark="heart-pin"');
  });
  it("has a wine background and a coral pin", async () => {
    expect(await pixel("public/icons/192.png", 4, 4)).toEqual([0x6b, 0x1d, 0x2f]);
    // Just above the heart, inside the pin's round top.
    expect(await pixel("public/icons/192.png", 96, 62)).toEqual([0xff, 0x6b, 0x4a]);
  });
});
