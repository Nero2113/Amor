import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TAB_ICONS } from "@/components/ui/icons";

const script = readFileSync(
  path.resolve(__dirname, "../../../design/scripts/02-components.js"),
  "utf8",
);

describe("tab icons: design file and code draw the same doodles", () => {
  it.each(Object.entries(TAB_ICONS))("%s uses the same line and accent paths", (_name, icon) => {
    expect(script).toContain(icon.line);
    expect(script).toContain(icon.accent);
  });
});
