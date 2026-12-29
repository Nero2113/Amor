"use client";

import { useMemo } from "react";
import { Organisers } from "@/components/moderation/Organisers";
import type {
  AdminOrgEvent,
  Applicant,
  OrganiserAdminActions,
} from "@/lib/moderation/organiser-types";

const PEOPLE: Applicant[] = [
  {
    userId: "u1",
    name: "Tobi",
    organisation: "Lagos Vibes",
    phone: "08031234567",
    link: "https://instagram.com/lagosvibes",
    note: "Monthly Afrobeats parties on the Island.",
    status: "pending",
    reason: null,
  },
  {
    userId: "u2",
    name: "Kemi",
    organisation: "Kemi's Kitchen Parties",
    phone: "08022223333",
    link: "https://kemiskitchen.example",
    note: null,
    status: "pending",
    reason: null,
  },
  {
    userId: "u3",
    name: "Seun",
    organisation: "Art Lovers Lagos",
    phone: "08099998888",
    link: "https://artloverslagos.example",
    note: null,
    status: "approved",
    reason: null,
    payoutsReady: false,
  },
];

/** Design preview: approving and removing work on screen; nothing is saved. */
export function SampleOrganisers() {
  const actions = useMemo<OrganiserAdminActions>(() => {
    const db: { people: Applicant[]; events: AdminOrgEvent[] } = {
      people: PEOPLE,
      events: [
        {
          id: "e1",
          name: "Gallery Night",
          startsAt: "2026-11-28T18:00:00Z",
          status: "live",
          checkins: 12,
        },
      ],
    };
    return {
      list: async () => db.people,
      decide: async (id, approve, reason) => {
        if (!approve && !reason.trim()) return { error: "Give a reason (they'll see it)." };
        db.people = db.people.map((p) =>
          p.userId === id
            ? { ...p, status: approve ? "approved" : "declined", reason: reason || null }
            : p,
        );
        return { ok: true };
      },
      remove: async (id, reason) => {
        db.people = db.people.map((p) =>
          p.userId === id ? { ...p, status: "removed", reason } : p,
        );
        return { ok: true };
      },
      events: async (id) => (id === "u3" ? db.events : []),
      removeCheckins: async (eventId) => {
        db.events = db.events.map((e) => (e.id === eventId ? { ...e, checkins: 0 } : e));
        return { ok: true };
      },
    };
  }, []);
  return (
    <div className="flex min-h-dvh flex-col bg-app px-4 py-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-6">
        <Organisers initial={PEOPLE} actions={actions} />
      </div>
    </div>
  );
}
