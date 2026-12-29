import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { TopPicks } from "@/components/discover/TopPicks";

afterEach(cleanup);

describe("Top Picks", () => {
  it("someone without a photo gets the sunset, never a blank card", () => {
    const pick = { id: "a", name: "Tobi", age: 28, photo: null } as never;
    const { container } = render(<TopPicks picks={[pick]} onOpen={() => {}} />);
    const frame = container.querySelector("[data-testid='top-pick-photo']")!;
    expect(frame).not.toBeNull();
    expect(frame.className).toMatch(/linear-gradient/);
  });
});
