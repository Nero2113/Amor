import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

/** Shown when a profile can't be opened (paused, deleted, not verified, or never existed). */
export default function PersonNotFound() {
  return (
    <div
      data-testid="person-not-found"
      className="mx-auto flex max-w-md flex-col items-center gap-4 pt-10 text-center"
    >
      <div className="flex h-36 w-28 -rotate-[4deg] items-center justify-center rounded-[3px] bg-surface p-2 pb-6 shadow-[0_3px_10px_rgba(46,10,20,0.16)]">
        <div className="grid size-full place-items-center rounded-[2px] border-2 border-dashed border-line text-heading-m text-ink-muted/60">
          ?
        </div>
      </div>
      <h1 className="text-heading-l text-ink">{app.people.notFoundTitle}</h1>
      <p className="text-body-m text-ink-muted">{app.people.notFoundBody}</p>
      <Button href="/discover">{app.people.backToDiscover}</Button>
    </div>
  );
}
