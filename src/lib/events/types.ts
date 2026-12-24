export type EventCard = {
  id: string;
  name: string;
  venue: string;
  area: string;
  startsAt: string;
  endsAt: string;
  link: string;
  description: string | null;
  organiser: string;
  canCheckIn: boolean;
  category: string;
  priceNaira: number | null;
  dressCode: string | null;
  ageMin: number | null;
  ageMax: number | null;
  capacity: number | null;
  /** Only once staff have approved them: 1-hour links. */
  posterUrl: string | null;
  trailerUrl: string | null;
};
export type CheckInResult = { result: "ok" | "wrong" | "own" | "paused"; name?: string };
export type EventsActions = { checkIn: (code: string) => Promise<CheckInResult> };
