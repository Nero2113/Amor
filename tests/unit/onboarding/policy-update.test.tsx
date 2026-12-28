import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
import { PolicyUpdate } from "@/components/onboarding/PolicyUpdate";
import { needsPolicyNotice, PRIVACY_VERSION, TERMS_VERSION } from "@/lib/onboarding/versions";
import app from "@/content/app.json";

const P = app.policyUpdate;
afterEach(() => {
  cleanup();
  localStorage.clear(); // "seen" is remembered on the device
});

describe("which members see the policy update notice", () => {
  it("members who agreed to an older version, once", () => {
    expect(
      needsPolicyNotice({ privacy_version: "2026-12-24", sensitive_at: "2026-12-24T10:00:00Z" }),
    ).toBe(true);
    expect(
      needsPolicyNotice({ privacy_version: PRIVACY_VERSION, sensitive_at: "2026-12-24T10:00:00Z" }),
    ).toBe(false);
  });
  it("not before they've agreed, nor while the sensitive-data ask is showing", () => {
    expect(needsPolicyNotice(null)).toBe(false);
    expect(needsPolicyNotice({ privacy_version: "2026-11-draft", sensitive_at: null })).toBe(false);
  });
  it("the version is today's change", () => {
    expect(PRIVACY_VERSION).toBe("2026-12-28.2");
    expect(TERMS_VERSION).toBe("2026-12-28.2");
  });
});

describe("the notice", () => {
  it("links both documents and goes once seen", async () => {
    const save = vi.fn().mockResolvedValue({});
    render(<PolicyUpdate save={save} />);
    const card = screen.getByRole("region", { name: P.title });
    expect(card.textContent).toContain(P.body);
    expect(screen.getByRole("link", { name: P.privacy }).getAttribute("href")).toMatch(
      /\/privacy$/,
    );
    expect(screen.getByRole("link", { name: P.terms }).getAttribute("href")).toMatch(/\/terms$/);
    fireEvent.click(screen.getByRole("button", { name: P.ok }));
    await waitFor(() => expect(screen.queryByRole("region", { name: P.title })).toBeNull());
    expect(save).toHaveBeenCalledOnce();
  });
  it("stays, with a message, when it didn't save", async () => {
    render(<PolicyUpdate save={vi.fn().mockRejectedValue(new Error("offline"))} />);
    fireEvent.click(screen.getByRole("button", { name: P.ok }));
    expect((await screen.findByRole("alert")).textContent).toBe(P.failed);
    expect(screen.getByRole("region", { name: P.title })).toBeTruthy();
  });
});
