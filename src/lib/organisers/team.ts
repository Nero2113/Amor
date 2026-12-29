"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import type { OrgEvent } from "@/lib/organise/types";
import { createServerClient } from "@/lib/supabase/server";

/** The organiser's door team, and the teams you're on. The database checks who you are and every rule. */
export type TeamRole = "door" | "cohost";
export type TeamMember = { id: string; email: string; role: TeamRole };
export type HelpingTeam = {
  organiser: string;
  organisation: string;
  role: TeamRole;
  /** Upcoming events, as the event editor takes them (no check-in code). */
  events: (OrgEvent & {
    /** Its door has closed; co-hosts keep it for 30 days, for the numbers only. */
    past?: boolean;
  })[];
};

const T = app.studio.team;
type EventRow = {
  id: string;
  name: string;
  venue: string;
  area: string;
  area_id: number;
  starts_at: string;
  ends_at: string;
  link: string;
  description: string | null;
  category: string;
  price_naira: number | null;
  dress_code: string | null;
  age_min: number | null;
  age_max: number | null;
  capacity: number | null;
  past?: boolean;
};

async function signedIn() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in?next=%2Fstudio");
  return supabase;
}
type Db = Awaited<ReturnType<typeof signedIn>>;

/** Undefined: can't tell (e.g. the database isn't updated yet), so show nothing. */
async function team(supabase: Db): Promise<TeamMember[] | undefined> {
  const { data, error } = await supabase.rpc("organiser_team_list");
  if (error) return undefined;
  return (data as { member: string; email: string; role: TeamRole }[]).map((r) => ({
    id: r.member,
    email: r.email,
    role: r.role,
  }));
}

export async function myTeamAction(): Promise<TeamMember[] | undefined> {
  return team(await signedIn());
}

export async function addTeamMemberAction(
  email: string,
  role: TeamRole,
): Promise<{ team?: TeamMember[]; error?: string }> {
  const supabase = await signedIn();
  const { error } = await supabase.rpc("add_team_member", { p_email: email, p_role: role });
  if (error) {
    return {
      error: error.code === "23514" ? T.badEmail : error.code === "P0001" ? T.full : T.failed,
    };
  }
  return fresh(supabase);
}

/** After a change: the new list, or a failure rather than success beside a stale list. */
async function fresh(supabase: Db) {
  const list = await team(supabase);
  return list ? { team: list } : { error: T.failed };
}

export async function removeTeamMemberAction(
  member: string,
): Promise<{ team?: TeamMember[]; error?: string }> {
  const supabase = await signedIn();
  const { error } = await supabase.rpc("remove_team_member", { p_member: member });
  // P0002: they've already gone (they left); the fresh list says so.
  if (error && error.code !== "P0002") return { error: T.failed };
  return fresh(supabase);
}

/** The teams you're on. Empty if none, or if the database isn't updated yet. */
export async function myTeamsAction(): Promise<HelpingTeam[]> {
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("my_teams");
  if (error) return [];
  return (
    data as {
      organiser: string;
      organisation: string;
      role: TeamRole;
      events: EventRow[];
    }[]
  ).map((t) => ({
    organiser: t.organiser,
    organisation: t.organisation,
    role: t.role,
    events: t.events.map((e) => ({
      id: e.id,
      name: e.name,
      venue: e.venue,
      areaId: e.area_id,
      area: e.area,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
      link: e.link,
      description: e.description,
      code: "",
      status: "live",
      checkins: null,
      category: e.category,
      priceNaira: e.price_naira,
      dressCode: e.dress_code,
      ageMin: e.age_min,
      ageMax: e.age_max,
      capacity: e.capacity,
      past: e.past,
    })),
  }));
}

export async function leaveTeamAction(organiser: string): Promise<{ error?: string }> {
  const supabase = await signedIn();
  const { error } = await supabase.rpc("leave_team", { p_organiser: organiser });
  // P0002: already off it (the organiser removed you).
  return error && error.code !== "P0002" ? { error: app.studio.helping.failed } : {};
}
