import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TicketScanner } from "@/components/moderation/TicketScanner";
import app from "@/content/app.json";

vi.mock("@/lib/tickets/qr-reader", () => ({
  canScanWithCamera: () => true,
  qrReader: async () => async () => null,
}));

const D = app.studio.door;
afterEach(() => {
  cleanup();
});

describe("Door scanner camera", () => {
  it("says to type the code when the camera won't start (no black box)", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia },
      configurable: true,
    });
    const { container } = render(
      <TicketScanner title="Door" labels={D} scan={vi.fn()} failed={D.failed} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: D.camera }));
    expect((await screen.findByRole("alert")).textContent).toBe(D.cameraFailed);
    expect(container.querySelector("video")).toBeNull();
    expect(getUserMedia).toHaveBeenCalled();
  });
});
