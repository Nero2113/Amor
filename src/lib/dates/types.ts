import type { DateTime } from "./times";

export type { DateTime };

/** A suggested date spot, as the plan sheet shows it. */
export type Spot = {
  id: string;
  name: string;
  kind: string;
  address: string | null;
  area: string;
  lat: number;
  lng: number;
  myMinutes: number | null;
  theirMinutes: number | null;
  /** A love you both have that fits this spot ("Suya"), or null. */
  reason: string | null;
};

export type DatePlan = {
  id: string;
  status: "proposed" | "set";
  proposerIsMe: boolean;
  spot: Spot;
  otherName: string;
  times: DateTime[];
  /** 1-based position of the picked time, once set. */
  chosen: number | null;
  spotChanged: boolean;
  /** False when the chat has ended (the blocker's kept card): read-only. */
  canAct: boolean;
};

export type DateResult = { plan?: DatePlan | null; error?: string };

/** What the chat saves dates through (design previews pass stand-ins). */
export type DateActions = {
  suggest: (matchId: string, query?: string, offset?: number) => Promise<Spot[]>;
  propose: (matchId: string, spotId: string, times: DateTime[]) => Promise<DateResult>;
  pick: (matchId: string, planId: string, position: number) => Promise<DateResult>;
  cancel: (matchId: string, planId: string) => Promise<DateResult>;
  /** The current plan again (when a date card arrives live). */
  refresh?: (matchId: string) => Promise<DateResult>;
  /** "Closed or wrong?" on a suggested spot. */
  flag?: (spotId: string, note?: string) => Promise<{ ok?: true; error?: string }>;
};
