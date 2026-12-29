const HOUR = 60 * 60 * 1000;

/**
 * Whether Studio offers "Open door scanner": from 2 hours before the start until the door closes, an hour after
 * the end. (The database itself only scans from 1 hour before.)
 */
export const doorLinkOpen = (startsAt: string, endsAt: string, now: string) =>
  Date.parse(now) >= Date.parse(startsAt) - 2 * HOUR &&
  Date.parse(now) <= Date.parse(endsAt) + HOUR;
