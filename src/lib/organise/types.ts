export type OrganiserStatus = {
  status: "pending" | "approved" | "declined" | "removed";
  reason: string | null;
  decidedAt?: string | null;
  /** The decision hasn't been acknowledged yet ("Got it"). */
  unseen?: boolean;
} | null;
export type Application = {
  name: string;
  organisation: string;
  phone: string;
  link: string;
  note: string;
};
export type OrgEvent = {
  id: string;
  name: string;
  venue: string;
  areaId: number;
  area: string;
  startsAt: string;
  endsAt: string;
  link: string;
  description: string | null;
  code: string;
  status: "live" | "cancelled";
  /** Null until the event has ended. */
  checkins: number | null;
  category: string;
  priceNaira: number | null;
  dressCode: string | null;
  ageMin: number | null;
  ageMax: number | null;
  capacity: number | null;
};
export type EventFields = {
  name: string;
  venue: string;
  areaId: number;
  startsAt: string;
  endsAt: string;
  link: string;
  description: string;
  category: string;
  priceNaira: number | null;
  dressCode: string | null;
  ageMin: number | null;
  ageMax: number | null;
  capacity: number | null;
  /** Tickets are sold on Amor, so the link is optional. */
  sellOnAmor?: boolean;
};

/** What the organiser screen saves through (the design preview passes stand-ins). */
export type OrganiseActions = {
  apply: (a: Application) => Promise<{ ok?: true; error?: string }>;
  save: (id: string | null, f: EventFields) => Promise<{ id?: string; error?: string }>;
  cancel: (id: string) => Promise<{ ok?: true; error?: string }>;
  newCode: (id: string) => Promise<{ code?: string; error?: string }>;
  events: () => Promise<OrgEvent[]>;
  status: () => Promise<OrganiserStatus>;
};
