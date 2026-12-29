import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MixerPage } from "@/components/mixers/MixerPage";
import { SAMPLE_CLASSES, sampleMixer, sampleTicket } from "@/components/mixers/sample";
import app from "@/content/app.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, replace() {} }) }));
afterEach(cleanup);
const now = new Date().toISOString();
const actions = new Proxy({}, { get: () => async () => ({}) }) as never;

function page(classes: typeof SAMPLE_CLASSES) {
  const ticket = { ...sampleTicket(now, false, false), vipSee: false };
  render(
    <MixerPage
      mixer={sampleMixer(now)}
      classes={classes}
      ticket={ticket}
      paidRef={null}
      guests={[]}
      requests={[]}
      actions={actions}
      now={now}
    />,
  );
}

describe("'Show me to VIP guests' on a mixer ticket", () => {
  it("shows when the mixer has VIP guests who can see who's coming", () => {
    page(SAMPLE_CLASSES);
    expect(screen.queryByText(app.mixers.showToVip)).not.toBeNull();
  });

  it("is hidden when no class at the mixer can see or sit with anyone", () => {
    page(SAMPLE_CLASSES.map((c) => ({ ...c, vipSee: false, vipSit: false })));
    expect(screen.queryByText(app.mixers.showToVip)).toBeNull();
  });
});
