"use client";

import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Spot } from "@/lib/dates/types";
import { tripTime } from "@/lib/location/trip";

const D = app.dates;
const KIND = D.kinds as Record<string, string>;

/** "~20 min for you · ~25 min for Chioma". */
export function tripLine(spot: Pick<Spot, "myMinutes" | "theirMinutes">, name: string) {
  const mine = tripTime(spot.myMinutes);
  const theirs = tripTime(spot.theirMinutes);
  if (!mine || !theirs) return "";
  return D.trip.replace("{mine}", mine).replace("{theirs}", theirs).replace("{name}", name);
}

/** Suggested spots as index cards: kind and area, why it's suggested, the trip for each of you. */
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
    <ul className="flex flex-col gap-3">
      {spots.map((s, i) => {
        const picked = s.id === chosen;
        return (
          <li
            key={s.id}
            data-testid="spot"
            className={cn(
              "flex items-center gap-3 rounded-[4px] border-2 bg-surface p-3 shadow-[0_2px_8px_rgba(46,10,20,0.1)]",
              picked ? "border-ink-brand" : "border-transparent",
              i % 3 === 1 ? "rotate-[0.4deg]" : i % 3 === 2 ? "-rotate-[0.4deg]" : "",
            )}
          >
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
          </li>
        );
      })}
    </ul>
  );
}
