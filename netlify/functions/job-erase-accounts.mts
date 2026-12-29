import { callJob } from "../lib/call-job";

/** Netlify scheduled function: daily at 03:15 Lagos: erase accounts whose 14 days are up (UTC schedule). */
export default async function run() {
  await callJob("erase-accounts", process.env);
}

export const config = { schedule: "15 2 * * *" };
