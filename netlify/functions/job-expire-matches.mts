import { callJob } from "../lib/call-job";

/** Netlify scheduled function: every 15 minutes: end quiet matches after 72 hours, send the 12-hours-left push (UTC schedule). */
export default async function run() {
  await callJob("expire-matches", process.env);
}

export const config = { schedule: "*/15 * * * *" };
