import { beforeEach, describe, expect, it, vi } from "vitest";
import app from "@/content/app.json";
import { addTeamMemberAction, removeTeamMemberAction } from "@/lib/organisers/team";

const rpc = vi.fn();
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "me" } } }) },
    rpc,
  }),
}));

describe("team actions", () => {
  // The change goes through, then the list can't be read.
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockImplementation(async (fn: string) =>
      fn === "organiser_team_list" ? { data: null, error: { code: "x" } } : { error: null },
    );
  });

  it("don't report success with a stale list", async () => {
    expect(await addTeamMemberAction("a@b.co", "door")).toEqual({ error: app.studio.team.failed });
    expect(await removeTeamMemberAction("id")).toEqual({ error: app.studio.team.failed });
  });
});
