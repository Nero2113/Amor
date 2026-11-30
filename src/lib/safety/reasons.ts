export const REASONS = [
  "scam",
  "harassment",
  "explicit",
  "fake",
  "underage",
  "danger",
  "other",
] as const;
export type Reason = (typeof REASONS)[number];
export type ReportState = { sent?: "urgent" | "normal"; blocked?: boolean; error?: string };
