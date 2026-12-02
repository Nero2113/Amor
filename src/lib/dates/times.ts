const LAGOS = "Africa/Lagos";

/** "Sat 5 Dec, 2:00pm": a date-plan time as people in Lagos say it. */
export function lagosLabel(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: LAGOS,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month}, ${parts.hour}:${parts.minute}${String(parts.dayPeriod).toLowerCase()}`;
}

export type DateTime = { startsAt: string; endsAt: string };

const DAY = 24 * 60 * 60 * 1000;
const lagosDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: LAGOS }).format(d);
/** Lagos has no daylight saving: always UTC+1. */
const lagosIso = (date: string, minutes: number) =>
  new Date(
    `${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00+01:00`,
  ).toISOString();
const dayLabel = (iso: string) => lagosLabel(iso).split(",")[0]!;

/** The days and half-hour starts (07:00–22:00 Lagos) a date can be offered for: from now until
 *  14 days ahead. Days with no start left are dropped. */
export function slotOptions(now: Date): { day: string; label: string; starts: string[] }[] {
  const end = now.getTime() + 14 * DAY;
  const out: { day: string; label: string; starts: string[] }[] = [];
  for (let i = 0; i <= 14; i++) {
    const day = lagosDate(new Date(now.getTime() + i * DAY));
    const starts: string[] = [];
    for (let m = 7 * 60; m <= 22 * 60; m += 30) {
      const iso = lagosIso(day, m);
      const t = new Date(iso).getTime();
      if (t > now.getTime() && t <= end) starts.push(iso);
    }
    if (starts.length) out.push({ day, label: dayLabel(starts[0]!), starts });
  }
  return out;
}

/** The same rules the database applies (date_time_ok). */
export function validTime(t: DateTime, now: Date): boolean {
  const s = new Date(t.startsAt).getTime();
  const e = new Date(t.endsAt).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return false;
  if (s <= now.getTime() || s > now.getTime() + 14 * DAY) return false;
  const lagos = new Date(s + 60 * 60 * 1000); // UTC+1
  const minutes = lagos.getUTCHours() * 60 + lagos.getUTCMinutes();
  if (lagos.getUTCSeconds() || minutes % 30 || minutes < 7 * 60 || minutes > 22 * 60) return false;
  const length = (e - s) / 60000;
  return length >= 60 && length <= 360;
}
