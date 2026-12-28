export type Applicant = {
  userId: string;
  name: string;
  organisation: string;
  phone: string;
  link: string;
  note: string | null;
  status: "pending" | "approved" | "declined" | "removed";
  reason: string | null;
  /** Has set up where ticket money goes (never the details). Absent while that can't be read. */
  payoutsReady?: boolean;
};
export type AdminOrgEvent = {
  id: string;
  name: string;
  startsAt: string;
  status: string;
  checkins: number;
};
export type OrganiserAdminActions = {
  list: () => Promise<Applicant[]>;
  decide: (
    userId: string,
    approve: boolean,
    reason: string,
  ) => Promise<{ ok?: true; error?: string }>;
  remove: (userId: string, reason: string) => Promise<{ ok?: true; error?: string }>;
  events: (userId: string) => Promise<AdminOrgEvent[]>;
  removeCheckins: (eventId: string, reason: string) => Promise<{ ok?: true; error?: string }>;
};
