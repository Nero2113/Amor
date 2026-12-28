"use client";

import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import app from "@/content/app.json";
import type { DeckCard } from "@/lib/discover/deck";

const T = app.discover.topPicks;
const TILT = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2", "rotate-0"];

/**
 * Design: Top Picks board (scrapbook). Today's most compatible people as small taped polaroids
 * above the deck: a sideways scroll row on phones, a row of five (or two rows on Fridays) on PC.
 * Tapping one opens their full profile to pass, note, Super Like or like. Hidden when empty.
 */
export function TopPicks({ picks, onOpen }: { picks: DeckCard[]; onOpen: (id: string) => void }) {
  if (!picks.length) return null;
  return (
    <section aria-labelledby="top-picks-title" className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="top-picks-title" className="text-heading-s text-ink">
          <span aria-hidden="true">✨ </span>
          {T.title}
        </h2>
        <p className="text-body-s text-ink-muted">{T.hint}</p>
      </div>
      <ul className="flex snap-x scroll-px-2 gap-3 overflow-x-auto px-2 pt-3 pb-3 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {picks.map((p, i) => (
          <li key={p.id} className="w-28 shrink-0 snap-start lg:w-auto">
            <button
              type="button"
              onClick={() => onOpen(p.id)}
              className={`relative block w-full rounded-[3px] bg-white p-1.5 pb-2 text-left shadow-[0_3px_10px_rgba(46,10,20,0.15)] transition-transform hover:-translate-y-0.5 hover:rotate-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand ${TILT[i % TILT.length]}`}
            >
              <span className="sr-only">{T.open.replace("{name}", p.name)}: </span>
              <span
                aria-hidden="true"
                className="absolute -top-2 left-1/2 h-4 w-10 -translate-x-1/2 -rotate-3 bg-highlight/70"
              />
              <span
                data-testid="top-pick-photo"
                // No photo (shouldn't happen once onboarding is done): the sunset, like chat avatars.
                className="relative block aspect-[4/5] overflow-hidden bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]"
              >
                {p.photo && (
                  <CroppedPhoto
                    src={p.photo.url}
                    alt=""
                    width={p.photo.width}
                    height={p.photo.height}
                    crop={p.photo.crop}
                  />
                )}
              </span>
              <span className="mt-1.5 block truncate text-label-m text-ink">
                {p.name}, {p.age}
              </span>
              {p.compat != null && (
                <span className="block text-label-s text-ink-brand">{p.compat}%</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
