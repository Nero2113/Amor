"use client";

import Link from "next/link";
import { useState } from "react";
import { cityText } from "@/lib/cities/copy";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { EventCard, EventsActions } from "@/lib/events/types";
import { naira, type MixerSummary } from "@/lib/mixers/types";
import { salesOpen } from "@/lib/events/buy";
import { priceLabel } from "@/lib/events/format";
import { CheckInForm } from "./CheckIn";
import { EventView } from "./EventView";

const E = app.events;
const TILT = ["-rotate-1", "rotate-1", "-rotate-[0.5deg]"];

/** Design: What's on. Events as torn tickets: name, venue and area, when, organiser, their link. */
export function WhatsOn({
  events,
  actions,
  mixers = [],
  city = "Lagos",
  embedded = false,
  bare = false,
  empty,
  now,
}: {
  events: EventCard[];
  /** The member's city ("{city} events from organisers…"). */
  city?: string;
  actions: EventsActions;
  /** Amor's own mixers, shown first (stamped "Amor Mixer"). */
  mixers?: MixerSummary[];
  /** Inside the Dates tab: no page title of its own. */
  embedded?: boolean;
  /** Just the list (an organiser's page), with its own words for none. */
  bare?: boolean;
  empty?: string;
  /** The server's time (sales stop at the start). */
  now?: string;
}) {
  const [shownAt] = useState(() => now ?? new Date().toISOString());
  const [checking, setChecking] = useState(false);
  const [open, setOpen] = useState<EventCard | null>(null);
  return (
    <div className={`flex w-full max-w-[44rem] flex-col gap-5 ${embedded || bare ? "" : "flex-1"}`}>
      {bare ? null : embedded ? (
        <p className="text-body-m text-ink-muted">{cityText(E.lead, city)}</p>
      ) : (
        <div>
          <h1 className="text-heading-l text-ink lg:text-display-l">{E.title}</h1>
          <p className="text-body-m text-ink-muted">{cityText(E.lead, city)}</p>
        </div>
      )}
      {mixers.length > 0 && (
        <ul className="flex flex-col gap-4">
          {mixers.map((m) => (
            <li
              key={m.id}
              data-testid="mixer"
              className="relative -rotate-[0.4deg] rounded-[6px] bg-ink-brand p-4 text-app shadow-[0_6px_18px_rgba(46,10,20,0.25)]"
            >
              <span className="absolute -top-3 right-4 z-10 rotate-3 rounded-[3px] bg-[#FFD66B] px-3 py-1 text-label-s text-ink shadow">
                {app.mixers.badge}
              </span>
              {m.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.coverUrl}
                  alt={m.name}
                  className="mb-3 aspect-[16/9] w-full rotate-[0.6deg] rounded-[2px] bg-white object-cover p-1.5 shadow-[0_4px_10px_rgba(0,0,0,0.3)]"
                />
              )}
              <a
                href={`/mixers/${m.id}`}
                className="text-heading-m underline decoration-dashed underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {m.name}
              </a>
              <p className="text-body-s opacity-90">
                {m.venue} · {m.area} · {lagosLabel(m.startsAt)}
              </p>
              {m.shortDescription && (
                <p className="text-body-m break-words">{m.shortDescription}</p>
              )}
              <p className="text-label-m">{E.mixerFrom.replace("{price}", naira(m.fromKobo))}</p>
            </li>
          ))}
        </ul>
      )}
      {events.length === 0 ? (
        <p className="text-body-m text-ink-muted">{empty ?? E.none}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {events.map((e, i) => (
            <li
              key={e.id}
              data-testid="event"
              className={cn(
                "relative flex overflow-hidden rounded-[6px] bg-surface shadow-[0_4px_14px_rgba(46,10,20,0.14)]",
                TILT[i % TILT.length],
              )}
            >
              <div className="flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 border-r-2 border-dashed border-line bg-[#FFE7B8] px-2 py-3 text-center">
                <span className="text-label-s text-ink-muted uppercase">
                  {lagosLabel(e.startsAt).split(" ")[0]}
                </span>
                <span className="text-heading-l leading-none text-ink">
                  {lagosLabel(e.startsAt).split(" ")[1]}
                </span>
                <span className="text-label-s text-ink">
                  {lagosLabel(e.startsAt).split(" ")[2]?.replace(",", "")}
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
                <p className="text-label-l text-ink">{e.name}</p>
                {priceLabel(e.priceNaira) && (
                  <p className="w-fit rounded-full bg-[#FFE7B8] px-2 text-label-s text-ink">
                    {priceLabel(e.priceNaira)}
                  </p>
                )}
                <p className="text-body-s text-ink-muted">
                  {e.venue} · {e.area}
                </p>
                <p className="text-body-s text-ink">{lagosLabel(e.startsAt).split(", ")[1]}</p>
                <p className="text-body-s text-ink-muted">
                  {E.by.replace("{organiser}", e.organiser)}
                </p>
                {e.description && (
                  <p className="line-clamp-2 text-body-s text-ink">{e.description}</p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  {!e.onAmor ? (
                    <a
                      href={e.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
                    >
                      {E.info} <span aria-hidden="true">&nbsp;↗</span>
                    </a>
                  ) : salesOpen(e.startsAt, shownAt) ? (
                    <Link
                      href={`/events/${e.id}`}
                      aria-label={E.buy.getTicketsLabel.replace("{name}", e.name)}
                      className="inline-flex min-h-11 items-center rounded-full bg-ink-brand px-4 text-label-m text-app focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {E.buy.getTickets}
                    </Link>
                  ) : (
                    <Link
                      href={`/events/${e.id}`}
                      className="inline-flex min-h-11 items-center text-label-m text-ink-muted underline decoration-dashed underline-offset-4"
                    >
                      {E.buy.closed}
                    </Link>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={E.moreLabel.replace("{name}", e.name)}
                    onClick={() => setOpen(e)}
                  >
                    {E.more}
                  </Button>
                  {e.canCheckIn && (
                    <Button type="button" variant="gold" onClick={() => setChecking(true)}>
                      {E.checkIn}
                    </Button>
                  )}
                </div>
              </div>
              {e.posterUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link from private storage
                <img
                  src={e.posterUrl}
                  alt={app.studio.form.poster}
                  className="aspect-[4/5] w-24 shrink-0 self-start object-cover sm:w-32"
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} label={open?.name ?? E.more}>
        <div className="flex flex-col gap-3 px-5 pt-12 pb-6">
          {open && (
            <EventView e={{ ...open, organiser: E.by.replace("{organiser}", open.organiser) }} />
          )}
        </div>
      </Sheet>
      <Sheet open={checking} onClose={() => setChecking(false)} label={E.checkInTitle}>
        <div className="flex flex-col gap-3 px-5 pt-12 pb-6">
          <h2 className="text-heading-m text-ink">{E.checkInTitle}</h2>
          {checking && <CheckInForm actions={actions} />}
        </div>
      </Sheet>
    </div>
  );
}
