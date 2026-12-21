"use client";

import { useState } from "react";
import { cityText } from "@/lib/cities/copy";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { EventCard, EventsActions } from "@/lib/events/types";
import { naira, type MixerSummary } from "@/lib/mixers/types";
import { CheckInForm } from "./CheckIn";

const E = app.events;
const TILT = ["-rotate-1", "rotate-1", "-rotate-[0.5deg]"];

/** Design: What's on. Events as torn tickets: name, venue and area, when, organiser, their link. */
export function WhatsOn({
  events,
  actions,
  mixers = [],
  city = "Lagos",
  embedded = false,
}: {
  events: EventCard[];
  /** The member's city ("{city} events from organisers…"). */
  city?: string;
  actions: EventsActions;
  /** Amor's own mixers, shown first (stamped "Amor Mixer"). */
  mixers?: MixerSummary[];
  /** Inside the Dates tab: no page title of its own. */
  embedded?: boolean;
}) {
  const [checking, setChecking] = useState(false);
  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-5">
      {embedded ? (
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
        <p className="text-body-m text-ink-muted">{E.none}</p>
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
                <p className="text-body-s text-ink-muted">
                  {e.venue} · {e.area}
                </p>
                <p className="text-body-s text-ink">{lagosLabel(e.startsAt).split(", ")[1]}</p>
                <p className="text-body-s text-ink-muted">
                  {E.by.replace("{organiser}", e.organiser)}
                </p>
                {e.description && <p className="text-body-s text-ink">{e.description}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <a
                    href={e.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
                  >
                    {E.info} <span aria-hidden="true">&nbsp;↗</span>
                  </a>
                  {e.canCheckIn && (
                    <Button type="button" variant="gold" onClick={() => setChecking(true)}>
                      {E.checkIn}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={checking} onClose={() => setChecking(false)} label={E.checkInTitle}>
        <div className="flex flex-col gap-3 px-5 pt-12 pb-6">
          <h2 className="text-heading-m text-ink">{E.checkInTitle}</h2>
          {checking && <CheckInForm actions={actions} />}
        </div>
      </Sheet>
    </div>
  );
}
