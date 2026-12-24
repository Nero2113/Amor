"use client";

import { Moves } from "@/components/moderation/Moves";
import type { AdminMove } from "@/lib/cities/types";

const MOVES: AdminMove[] = [
  {
    id: "00000000-0000-0000-0000-00000000aa01",
    firstName: "Tolu",
    fromCity: "Lagos",
    fromArea: "Yaba",
    toCity: "Abuja",
    toArea: "Wuse 2",
    note: "Got a new job at the ministry, moved last week.",
    createdAt: "2026-12-09T10:30:00Z",
    accountAgeDays: 41,
    pastMoves: 0,
    hasPlus: true,
    upcomingTickets: 1,
  },
  {
    id: "00000000-0000-0000-0000-00000000aa02",
    firstName: "Ikenna",
    fromCity: "Abuja",
    fromArea: "Gwarinpa",
    toCity: "Port Harcourt",
    toArea: "GRA",
    note: null,
    createdAt: "2026-12-09T15:05:00Z",
    accountAgeDays: 6,
    pastMoves: 2,
    hasPlus: false,
    upcomingTickets: 0,
  },
  {
    id: "00000000-0000-0000-0000-00000000aa03",
    firstName: "Femi",
    fromCity: "Lagos",
    fromArea: "Surulere",
    toCity: "Port Harcourt",
    toArea: "Woji",
    note: null,
    createdAt: "2026-12-09T16:40:00Z",
    accountAgeDays: 22,
    pastMoves: 0,
    hasPlus: false,
    upcomingTickets: 0,
  },
];

/** Staff Moves page with made-up requests. Deciding here only changes the preview; Femi's shows what happens when someone else got there first. */
export function SampleMoves() {
  return (
    <Moves
      initial={MOVES}
      actions={{
        // Femi's was already decided by another staff member.
        decide: async (id) => (id.endsWith("aa03") ? { ok: false, gone: true } : { ok: true }),
      }}
    />
  );
}
