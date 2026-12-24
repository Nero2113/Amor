import { callJob } from "../lib/call-job";

/** Netlify scheduled function: hourly: Plus card renewals, grace and lapsing, reminders (UTC schedule). */
export default async function run() {
  await callJob("plus", process.env);
}

export const config = { schedule: "0 * * * *" };
