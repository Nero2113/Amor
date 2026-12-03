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
};
export type CheckInResult = { result: "ok" | "wrong" | "own" | "paused"; name?: string };
export type EventsActions = { checkIn: (code: string) => Promise<CheckInResult> };
