import app from "@/content/app.json";

const D = app.discover.deck;

/** Nobody new to show: a friendly taped note, never an error or a spinner. */
export function DeckEmpty() {
  return (
    <div
      data-testid="deck-empty"
      className="mx-auto flex w-full max-w-[22rem] flex-col items-center gap-4 pt-6 text-center"
    >
      <div className="relative flex h-44 w-36 -rotate-3 items-center justify-center rounded-[4px] bg-surface p-3 pb-6 shadow-[0_4px_14px_rgba(46,10,20,0.16)] before:absolute before:-top-2.5 before:left-1/2 before:h-5 before:w-14 before:-translate-x-1/2 before:rotate-[-4deg] before:bg-highlight/80 before:content-['']">
        <div className="grid size-full place-items-center rounded-[2px] border-2 border-dashed border-line text-heading-l text-ink-muted/60">
          ♥
        </div>
      </div>
      <h2 className="text-heading-m text-ink">{D.emptyTitle}</h2>
      <p className="text-body-m text-ink-muted">{D.emptyBody}</p>
    </div>
  );
}
