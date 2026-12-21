import { callJob } from "../lib/call-job";

/** Netlify scheduled function: every 15 minutes: date reminders, "Home safe?", lapsed plans, cleanup (UTC schedule). */
export default async function run() {
  await callJob("date-reminders", process.env);
}

export const config = { schedule: "*/15 * * * *" };
