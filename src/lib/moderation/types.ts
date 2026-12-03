export type QueueItem = {
  reportId: string;
  reportedName: string;
  reason: string;
  urgent: boolean;
  createdAt: string;
  dueAt: string;
  overdue: boolean;
  earlierReports: number;
};
export type ContextLine = {
  position: number;
  sender: "reporter" | "reported";
  kind: "text" | "voice";
  body?: string;
  voiceUrl?: string;
  seconds?: number;
  flags: string[];
  sentAt: string;
};
export type ReportDetail = {
  id: string;
  reason: string;
  urgent: boolean;
  note?: string;
  createdAt: string;
  status: string;
  reported: { id: string; name: string; status: string } | null;
  context: ContextLine[];
  /** A copy of their latest date plan, taken when the report was made. */
  date?: {
    spotName: string;
    spotAddress: string | null;
    status: string;
    startsAt: string | null;
    endsAt: string | null;
  } | null;
  history: { action: string; days?: number; reason: string; at: string }[];
};
export type AppealItem = {
  appealId: string;
  memberName: string;
  body: string;
  banReason: string;
  mine: boolean;
  createdAt: string;
};
export type ModState = { error?: string; done?: boolean };
