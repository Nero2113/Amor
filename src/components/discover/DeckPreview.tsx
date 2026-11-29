import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

/**
 * Discover before the real deck (Phase 3): a scrapbook stack of taped polaroids where the
 * top one keeps demonstrating a swipe right with a LIKE stamp. Scenery only, never people,
 * so nobody mistakes it for real members. Still under reduced motion.
 */
const CARD =
  "absolute inset-x-[8%] top-4 bottom-6 rounded-sm bg-surface p-2.5 pb-14 shadow-[0_6px_18px_rgba(46,10,20,0.22)] " +
  "before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-14 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/80 before:content-['']";

const CAPTION = (
  <span aria-hidden="true" className="absolute right-4 bottom-4 left-4 flex flex-col gap-2">
    <span className="h-2.5 w-2/3 rounded-full bg-[#F3DDD5]" />
    <span className="h-2 w-2/5 rounded-full bg-[#F3DDD5]" />
  </span>
);

export function DeckPreview() {
  return (
    <div
      role="img"
      aria-label={app.discover.deckLabel}
      className="relative mx-auto h-[24rem] w-full max-w-[19rem] lg:h-[28rem] lg:max-w-[22rem]"
    >
      <div data-testid="deck-card" className={cn(CARD, "-rotate-6")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static illustration */}
        <img src="/samples/palm-tall.jpg" alt="" className="size-full rounded-[2px] object-cover" />
        {CAPTION}
      </div>
      <div data-testid="deck-card" className={cn(CARD, "rotate-[5deg]")}>
        <div className="size-full rounded-[2px] bg-[linear-gradient(200deg,#FFD9CC,#E0482B)]" />
        {CAPTION}
      </div>
      <div data-testid="deck-card" className={cn(CARD, "-rotate-2 animate-deck-swipe")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static illustration */}
        <img
          src="/samples/lagoon-wide.jpg"
          alt=""
          className="size-full rounded-[2px] object-cover object-[50%_35%]"
        />
        {CAPTION}
        <span className="absolute top-5 -left-3 -rotate-[10deg] rounded-full bg-highlight px-3 py-1 text-label-s text-on-accent shadow-[0_3px_8px_rgba(46,10,20,0.3)]">
          {app.discover.topPick}
        </span>
        <span className="absolute top-10 right-5 rotate-[14deg] animate-deck-stamp rounded-md border-4 border-accent px-3 py-1 text-heading-m text-accent opacity-0">
          {app.discover.stamp}
        </span>
      </div>
    </div>
  );
}
