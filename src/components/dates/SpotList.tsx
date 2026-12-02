"use client";

import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Spot } from "@/lib/dates/types";
import { lookUpLink, mapsLink } from "@/lib/dates/links";
import { tripTime } from "@/lib/location/trip";
import { SpotDoodle } from "./SpotDoodle";

const D = app.dates;
const KIND = D.kinds as Record<string, string>;

/** "~20 min for you · ~25 min for Chioma". */
export function tripLine(spot: Pick<Spot, "myMinutes" | "theirMinutes">, name: string) {
  const mine = tripTime(spot.myMinutes);
  const theirs = tripTime(spot.theirMinutes);
  if (!mine || !theirs) return "";
  return D.trip.replace("{mine}", mine).replace("{theirs}", theirs).replace("{name}", name);
}

/** "Look it up ↗ · Open in Maps ↗": find out more about a spot before you go. */
export function SpotLinks({ spot }: { spot: Pick<Spot, "name" | "area"> }) {
  const link =
    "inline-flex min-h-11 items-center gap-1 text-label-m text-ink-brand underline decoration-dashed underline-offset-4";
  return (
    <span className="flex flex-wrap gap-x-4">
      <a href={lookUpLink(spot)} target="_blank" rel="noopener noreferrer" className={link}>
        {D.lookUp} <span aria-hidden="true">↗</span>
        <span className="sr-only"> {D.newTab}</span>
      </a>
      <a href={mapsLink(spot)} target="_blank" rel="noopener noreferrer" className={link}>
        {D.openMaps} <span aria-hidden="true">↗</span>
        <span className="sr-only"> {D.newTab}</span>
      </a>
    </span>
  );
}

const TILTS = [-4, 3, -2, 4];

/** Suggested spots as index cards: the kind's doodle stamp, kind and area, why it's suggested,
 *  the trip for each of you, and links to find out more. */
export function SpotList({
  spots,
  name,
  chosen,
  onChoose,
}: {
  spots: Spot[];
  name: string;
  chosen: string | null;
  onChoose: (spot: Spot) => void;
}) {
  if (!spots.length)
    return <p className="py-6 text-center text-body-m text-ink-muted">{D.noSpots}</p>;
  return (
    <ul className="flex flex-col gap-4">
      {spots.map((s, i) => {
        const picked = s.id === chosen;
        return (
          <li
            key={s.id}
            data-testid="spot"
            className={cn(
              "flex flex-col gap-2 rounded-[4px] border-2 bg-surface p-3 shadow-[0_2px_8px_rgba(46,10,20,0.1)]",
              picked ? "border-ink-brand" : "border-transparent",
              i % 3 === 1 ? "rotate-[0.4deg]" : i % 3 === 2 ? "-rotate-[0.4deg]" : "",
            )}
          >
            <div className="flex items-start gap-3">
              <SpotDoodle kind={s.kind} tilt={TILTS[i % TILTS.length]} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-label-l text-ink">{s.name}</p>
                <p className="text-body-s text-ink-muted">
                  {KIND[s.kind] ?? s.kind} · {s.area}
                </p>
                {s.reason && (
                  <p className="w-fit -rotate-1 rounded-full bg-highlight px-2 py-0.5 text-label-s text-ink">
                    {D.reason.replace("{love}", s.reason)}
                  </p>
                )}
                {tripLine(s, name) && <p className="text-body-s text-ink">{tripLine(s, name)}</p>}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SpotLinks spot={s} />
              <button
                type="button"
                aria-label={picked ? `${D.chosen}: ${s.name}` : D.choose.replace("{spot}", s.name)}
                aria-pressed={picked}
                onClick={() => onChoose(s)}
                className={cn(
                  "min-h-11 shrink-0 rounded-[3px] px-4 text-label-m shadow-[0_2px_6px_rgba(46,10,20,0.15)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  picked ? "bg-ink-brand text-app" : "bg-accent text-ink",
                )}
              >
                {picked ? D.chosen : D.choose.replace(" {spot}", "")}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
