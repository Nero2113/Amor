/** Emails are compared trimmed and lower-cased everywhere (sign-in, bans). */
export const normalizeEmail = (s: string) => s.trim().toLowerCase();
