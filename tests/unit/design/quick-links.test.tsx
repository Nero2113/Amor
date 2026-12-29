import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/app/settings" }));
import { QuickLinks } from "@/components/ui/AppNav";

afterEach(cleanup);

describe("Amor Plus quick link", () => {
  for (const layout of ["bar", "side"] as const) {
    it(`uses Amor's sparkle doodle, not an emoji (${layout})`, () => {
      const { container } = render(<QuickLinks layout={layout} />);
      const plus = container.querySelector("a[href^='/plus']")!;
      expect(plus.querySelector("[data-testid='plus-doodle']")).not.toBeNull();
      expect(plus.textContent).not.toContain("✨");
    });
  }
});
