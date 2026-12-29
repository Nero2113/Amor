import { callJob } from "../lib/call-job";

/** Netlify scheduled function: every 5 minutes: ticket holds, waitlist offers, mixer pushes, payment re-checks, refunds (UTC schedule). */
export default async function run() {
  await callJob("mixers", process.env);
}

export const config = { schedule: "*/5 * * * *" };
