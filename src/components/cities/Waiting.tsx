import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { lagosLabel } from "@/lib/dates/times";
import app from "@/content/app.json";
import { CITY_NAMES } from "@/lib/cities/types";
import type { CityStatus } from "@/lib/cities/data";
import { InviteButton } from "./InviteButton";

const W = app.cities.waiting;

/** In place of Discover while a member's city hasn't opened: how many are waiting, and what to do meanwhile.
 *  `compact` is the one-line version for other tabs (Likes, Events). */
export type WaitingTicket = { mixerId: string; mixerName: string; startsAt: string };

export function Waiting({
  status,
  compact = false,
  tickets = [],
}: {
  status: CityStatus;
  compact?: boolean;
  /** Paid tickets for mixers still to come (e.g. from before a move): always reachable. */
  tickets?: WaitingTicket[];
}) {
  const elsewhere = status.cityId === "elsewhere";
  const city = elsewhere ? null : status.cityName;
  if (compact)
    return (
      <p
        data-testid="city-waiting"
        className="max-w-[26rem] text-center text-body-m text-ink-muted"
      >
        {W.short.replace("{city}", city ?? "your city")}
      </p>
    );
  const count =
    status.waiting == null
      ? null
      : status.waiting === 1
        ? W.countOne
        : W.count.replace("{n}", status.waiting.toLocaleString("en-NG"));
  return (
    <section
      data-testid="city-waiting"
      aria-labelledby="waiting-title"
      className="relative mx-auto flex w-full max-w-[26rem] -rotate-1 animate-drop-in flex-col gap-4 rounded-sm bg-surface p-6 shadow-[0_4px_12px_rgba(46,10,20,0.14)] before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-16 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/80 before:content-['']"
    >
      <h2 id="waiting-title" className="text-heading-m text-ink">
        {W.title.replace("{city}", city ?? "your city")}
      </h2>
      {count && (
        <p className="w-fit rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-1 text-label-m text-ink">
          {count}
        </p>
      )}
      <p className="text-body-m text-ink-muted">{W.body}</p>
      {status.suggestedCity && (
        <Link href="/city" className={buttonClasses("gold", "md", "w-full")}>
          {W.pickArea.replace("{city}", CITY_NAMES[status.suggestedCity])}
        </Link>
      )}
      {tickets.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-label-m text-ink">{W.tickets}</h3>
          <ul className="flex flex-col gap-2">
            {tickets.map((t) => (
              <li key={t.mixerId}>
                <Link
                  href={`/mixers/${t.mixerId}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-label-m text-ink"
                >
                  <span>🎟️ {t.mixerName}</span>
                  <span className="text-body-s text-ink-muted">{lagosLabel(t.startsAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href="/profile" className={buttonClasses("primary", "md")}>
          {W.profile}
        </Link>
        {city && <InviteButton city={city} />}
      </div>
    </section>
  );
}
