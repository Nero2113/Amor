import type { DateActions, DatePlan, DateTime, Spot } from "@/lib/dates/types";

/** Made-up spots near Yaba and Lekki for design previews. */
export const SAMPLE_SPOTS: Spot[] = [
  ["Suya Spot", "grill", "Lekki Phase 1", "12 Admiralty Way", 6.447, 3.472, 22, 26, "Suya"],
  ["Lagoon Café", "cafe", "Ikoyi", "4 Bourdillon Rd", 6.452, 3.433, 18, 16, null],
  [
    "Island Art House",
    "gallery",
    "Victoria Island",
    "9 Tiamiyu Savage St",
    6.431,
    3.421,
    24,
    19,
    null,
  ],
  [
    "Elegushi Beach",
    "beach",
    "Lekki Phase 1",
    "Elegushi Beach Rd",
    6.435,
    3.474,
    28,
    8,
    "Beach days",
  ],
  ["Palm Cinema", "cinema", "Yaba", "1 Herbert Macaulay Way", 6.509, 3.378, 0, 40, null],
  ["Freedom Park", "park", "Lagos Island", "1 Hospital Rd", 6.451, 3.397, 19, 24, null],
  ["Rooftop Lounge", "lounge", "Victoria Island", "22 Adeola Odeku St", 6.43, 3.42, 25, 18, null],
  [
    "Marina View Hotel",
    "hotel",
    "Victoria Island",
    "3 Ozumba Mbadiwe Ave",
    6.436,
    3.428,
    26,
    17,
    null,
  ],
].map(([name, kind, area, address, lat, lng, mine, theirs, reason], i) => ({
  id: `00000000-0000-4000-8000-0000000005${String(i + 1).padStart(2, "0")}`,
  name: name as string,
  kind: kind as string,
  area: area as string,
  address: address as string,
  lat: lat as number,
  lng: lng as number,
  myMinutes: mine as number,
  theirMinutes: theirs as number,
  reason: reason as string | null,
}));

/** On-screen stand-ins: planning works in the preview, nothing is sent. */
export function sampleDateActions(otherName: string, start: DatePlan | null = null): DateActions {
  let plan: DatePlan | null = start;
  const made = (spot: Spot, times: DateTime[], proposerIsMe: boolean): DatePlan => ({
    id: "00000000-0000-4000-8000-000000000600",
    status: "proposed",
    proposerIsMe,
    spot,
    otherName,
    times,
    chosen: null,
    spotChanged: false,
    canAct: true,
  });
  return {
    suggest: async (_m, query, offset = 0) =>
      SAMPLE_SPOTS.filter(
        (s) => !query || s.name.toLowerCase().includes(query.trim().toLowerCase()),
      ).slice(offset, offset + 10),
    propose: async (_m, spotId, times) => {
      plan = made(
        SAMPLE_SPOTS.find((s) => s.id === spotId)!,
        times,
        true,
      );
      return { plan };
    },
    pick: async (_m, _p, position) => {
      if (!plan) return { error: "Nothing to pick in the preview." };
      plan = { ...plan, status: "set", chosen: position };
      return { plan };
    },
    flag: async () => ({ ok: true }),
    cancel: async () => {
      plan = null;
      return { plan: null };
    },
  };
}

/** A plan Chioma proposed: three times on the next few days, at Elegushi Beach. */
export function sampleProposal(now: string, otherName: string): DatePlan {
  const day = (n: number, h: number) => {
    const d = new Date(Date.parse(now) + n * 24 * 3600 * 1000);
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
    return new Date(`${date}T${String(h).padStart(2, "0")}:00:00+01:00`).toISOString();
  };
  const t = (n: number, h: number) => ({ startsAt: day(n, h), endsAt: day(n, h + 2) });
  return {
    id: "00000000-0000-4000-8000-000000000601",
    status: "proposed",
    proposerIsMe: false,
    spot: SAMPLE_SPOTS[3]!,
    otherName,
    times: [t(1, 14), t(1, 18), t(2, 16)],
    chosen: null,
    spotChanged: false,
    canAct: true,
  };
}
