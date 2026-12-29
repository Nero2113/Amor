import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HomeSafe } from "@/components/dates/HomeSafe";
import app from "@/content/app.json";

const H = app.dates.homeSafe;
const checkins = [
  { planId: "5526a268-0000-4000-8000-000000000001", otherName: "Moses", spotName: "Suya Spot" },
];
const title = H.title.replace("{name}", "Moses");
afterEach(cleanup);

describe("Home safe? note", () => {
  it("closes once 'Yes, I'm home' is saved", async () => {
    const answer = vi.fn().mockResolvedValue({ ok: true });
    render(<HomeSafe checkins={checkins} answer={answer} />);
    fireEvent.click(screen.getByRole("button", { name: H.yes }));
    await waitFor(() => expect(screen.queryByRole("region", { name: title })).toBeNull());
    expect(answer).toHaveBeenCalledWith(checkins[0]!.planId, "safe");
  });

  it("stays, with a message, when the answer wasn't saved (so it can't come back by surprise)", async () => {
    const answer = vi.fn().mockResolvedValue({});
    render(<HomeSafe checkins={checkins} answer={answer} />);
    fireEvent.click(screen.getByRole("button", { name: H.yes }));
    expect((await screen.findByRole("alert")).textContent).toBe(H.notSaved);
    expect(screen.getByRole("region", { name: title })).toBeTruthy();
  });

  it("stays, with a message, when saving throws", async () => {
    const answer = vi.fn().mockRejectedValue(new Error("Server Action not found"));
    render(<HomeSafe checkins={checkins} answer={answer} />);
    fireEvent.click(screen.getByRole("button", { name: H.yes }));
    expect((await screen.findByRole("alert")).textContent).toBe(H.notSaved);
  });

  it("saves through the check-in address when no answer function is given", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<HomeSafe checkins={checkins} />);
    fireEvent.click(screen.getByRole("button", { name: H.yes }));
    await waitFor(() => expect(screen.queryByRole("region", { name: title })).toBeNull());
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/checkin");
    vi.unstubAllGlobals();
  });
});
