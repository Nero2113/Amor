import { timingSafeEqual } from "node:crypto";

/** A job secret shorter than this is treated as not configured. */
const MIN_SECRET = 32;

/**
 * Is this request from our scheduler? It must send `Authorization: Bearer <CRON_SECRET>`.
 * Compared in constant time; with no (or a too-short) secret configured, nothing is allowed.
 */
export function jobAllowed(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_SECRET || !authorization?.startsWith("Bearer ")) return false;
  const given = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
