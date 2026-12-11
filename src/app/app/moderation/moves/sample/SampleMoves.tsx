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
];

/** Staff Moves page with made-up requests. Deciding here only changes the preview. */
export function SampleMoves() {
  return <Moves initial={MOVES} actions={{ decide: async () => ({ ok: true }) }} />;
}
