import { describe, expect, it } from "vitest";
import { exportFilename } from "@/lib/settings/export";

describe("exportFilename", () => {
  it("names the file with the Lagos date", () => {
    expect(exportFilename(new Date("2026-12-11T23:30:00Z"))).toBe("amor-my-data-2026-12-12.json");
    expect(exportFilename(new Date("2026-12-11T10:00:00Z"))).toBe("amor-my-data-2026-12-11.json");
  });
});
