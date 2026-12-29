/**
 * Versions of the documents people agree to. Bump both dates when the legal text changes in a way that matters:
 * members who agreed to an older version see the "We've updated…" notice once (see needsPolicyNotice).
 */
export const TERMS_VERSION = "2026-12-28.2";
export const PRIVACY_VERSION = "2026-12-28.2";

/**
 * The once-only notice after a change: for members who agreed to an older privacy version. Not before they've
 * agreed at all (onboarding asks), and not while the sensitive-data ask is showing (answering it records this version).
 */
export function needsPolicyNotice(
  row: { privacy_version: string; sensitive_at: string | null } | null,
  current: string = PRIVACY_VERSION,
): boolean {
  return !!row && row.sensitive_at !== null && row.privacy_version !== current;
}
