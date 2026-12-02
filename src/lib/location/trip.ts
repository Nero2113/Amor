/**
 * How far away someone is, as people in Lagos think about it: a trip time, rounded so it never
 * pinpoints anyone. Trips are between neighbourhood centres (never a member's real location).
 */

/** Rounded minutes: nearest 5 under an hour, nearest 10 from an hour; 0 only for the same area. */
export function roundTrip(minutes: number): number {
  if (minutes <= 0) return 0;
  const step = minutes >= 60 ? 10 : 5;
  return Math.max(5, Math.round(minutes / step) * step);
}

/** "Yaba · ~25 min away", "Yaba · your area", "Ajah · ~2 hr away", or just the area. */
export function tripLabel(area: string, minutes: number | null): string {
  if (minutes === null) return area;
  const m = roundTrip(minutes);
  if (m === 0) return `${area} · your area`;
  if (m < 60) return `${area} · ~${m} min away`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${area} · ~${h} hr${rest ? ` ${rest} min` : ""} away`;
}

/** "~20 min", "~1 hr 10 min", "nearby" (same area), or "" when unknown: a trip on a date card. */
export function tripTime(minutes: number | null): string {
  if (minutes === null) return "";
  const m = roundTrip(minutes);
  if (m === 0) return "nearby";
  if (m < 60) return `~${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `~${h} hr${rest ? ` ${rest} min` : ""}`;
}
