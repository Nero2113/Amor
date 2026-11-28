/**
 * Between "Send my code" and "Continue" we remember the email (and where to go next) in a
 * short-lived, httpOnly cookie, so the email never appears in the address bar or logs.
 */
export const PENDING_COOKIE = "amor_signin";
export const PENDING_MAX_AGE = 600; // the code's lifetime: 10 minutes

export type Pending = { email: string; next: string };

export function readPending(raw: string | undefined): Pending | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Pending>;
    return typeof v.email === "string" && typeof v.next === "string"
      ? { email: v.email, next: v.next }
      : null;
  } catch {
    return null;
  }
}
