import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { markSeen, readSeen } from "@/lib/ui/seen";
import { PolicyUpdate } from "@/components/onboarding/PolicyUpdate";
import { ConsentUpdate } from "@/components/onboarding/ConsentUpdate";
import { DecisionNotice } from "@/components/studio/DecisionNotice";
import app from "@/content/app.json";

afterEach(() => {
  cleanup();
  localStorage.clear();
  refresh.mockClear();
});

const ok = async () => ({});

describe("one-time notices stay dismissed on every tab", () => {
  it("remembers what was seen on this device", () => {
    expect(readSeen("policy:x")).toBe(false);
    markSeen("policy:x");
    expect(readSeen("policy:x")).toBe(true);
    expect(readSeen("policy:y")).toBe(false);
  });

  it("the policy notice: OK once, then gone on the next page too", async () => {
    const first = render(<PolicyUpdate save={ok} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: app.policyUpdate.ok }));
    });
    expect(screen.queryByText(app.policyUpdate.title)).toBeNull();
    expect(refresh).toHaveBeenCalled();
    first.unmount();
    // Another tab renders a fresh copy from (possibly stale) server data.
    render(<PolicyUpdate save={ok} />);
    expect(screen.queryByText(app.policyUpdate.title)).toBeNull();
  });

  it("a newer policy version is shown again", async () => {
    render(<PolicyUpdate save={ok} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: app.policyUpdate.ok }));
    });
    cleanup();
    render(<PolicyUpdate save={ok} version="2099-01-01" />);
    expect(screen.getByText(app.policyUpdate.title)).toBeTruthy();
  });

  it("an open notice disappears from other copies on the page when one is dismissed", async () => {
    render(
      <>
        <PolicyUpdate save={ok} />
        <PolicyUpdate save={ok} />
      </>,
    );
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: app.policyUpdate.ok })[0]!);
    });
    expect(screen.queryAllByText(app.policyUpdate.title)).toHaveLength(0);
  });

  it("the sensitive-data notice stays gone after agreeing", async () => {
    const first = render(<ConsentUpdate save={ok} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(screen.getAllByRole("button").at(-1)!);
    });
    first.unmount();
    const again = render(<ConsentUpdate save={ok} />);
    expect(again.container.textContent).toBe("");
  });

  it("the organiser decision card stays gone after Got it", async () => {
    const status = {
      status: "approved",
      unseen: true,
      reason: null,
      decidedAt: "2026-12-28T10:00:00Z",
    } as never;
    const first = render(<DecisionNotice status={status} onSeen={async () => {}} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: app.studio.notice.gotIt }));
    });
    first.unmount();
    render(<DecisionNotice status={status} onSeen={async () => {}} />);
    expect(screen.queryByText(app.studio.notice.approvedTitle)).toBeNull();
  });
});
