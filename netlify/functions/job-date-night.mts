import { callJob } from "../lib/call-job";

/** Netlify scheduled function: Fridays at 19:00 Lagos: "Date night is on" (UTC schedule). */
export default async function run() {
  await callJob("date-night", process.env);
}

export const config = { schedule: "0 18 * * 5" };
