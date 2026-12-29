import { describe, expect, it } from "vitest";
import { withOrganiserData } from "@/lib/settings/export";

describe("Download my data: organisers", () => {
  it("adds their events and the state of each poster or trailer, without storage paths", () => {
    const out = withOrganiserData(
      { profile: { first_name: "Tobi" } },
      [{ id: "e1", name: "Games Night" }],
      [
        {
          event_id: "e1",
          kind: "poster",
          status: "declined",
          reason: "Phone number",
          storage_path: "u/p.webp",
        },
      ],
    );
    expect(out.organised_events).toEqual([{ id: "e1", name: "Games Night" }]);
    expect(out.event_media).toEqual([
      { event_id: "e1", kind: "poster", status: "declined", reason: "Phone number" },
    ]);
    expect(out.profile).toEqual({ first_name: "Tobi" });
  });
  it("leaves members who don't organise alone", () => {
    expect(withOrganiserData({ a: 1 }, null, null)).toEqual({ a: 1 });
  });
});
