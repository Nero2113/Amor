import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DatesTab } from "@/components/dates/DatesTab";
import app from "@/content/app.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
afterEach(cleanup);
const T = app.datesTab;

describe("Dates tab: planning a date", () => {
  it("with no matches at all: match with someone first", () => {
    render(<DatesTab dates={[]} matches={[]} mixers={null} />);
    expect(screen.getByText(T.noMatches)).toBeTruthy();
  });

  it("when every match already has a date: never says 'match with someone first'", () => {
    const plan = { status: "set", spot: { name: "Art Centre" }, slots: [] } as never;
    render(<DatesTab dates={[{ matchId: "m1", plan }]} matches={[]} mixers={null} />);
    expect(screen.queryByText(T.noMatches)).toBeNull();
    expect(screen.getByText(T.allPlanned)).toBeTruthy();
  });
});
