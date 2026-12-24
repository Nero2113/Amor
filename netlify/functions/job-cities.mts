import { callJob } from "../lib/call-job";

/** Netlify scheduled function: every 5 minutes: the one push to everyone waiting when a city opens (UTC schedule). */
export default async function run() {
  await callJob("cities", process.env);
}

export const config = { schedule: "*/5 * * * *" };
