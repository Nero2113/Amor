import Link from "next/link";
import app from "@/content/app.json";

const N = app.discover.dealbreakerNote;

/** When dealbreakers moved people to the back of the deck: say so (nobody vanishes silently). */
export function DealbreakerNote({ count }: { count: number }) {
  if (count < 1) return null;
  return (
    <p
      data-testid="dealbreaker-note"
      className="flex w-full max-w-[36rem] flex-wrap items-center justify-between gap-2 self-center rounded-[3px] bg-surface px-4 py-2 text-body-s text-ink-muted shadow-[0_2px_6px_rgba(46,10,20,0.08)]"
    >
      <span>{count === 1 ? N.one : N.many.replace("{n}", String(count))}</span>
      <Link
        href="/profile/values?from=discover"
        className="inline-flex min-h-11 items-center text-label-s text-ink-brand underline decoration-dashed underline-offset-4"
      >
        {N.edit}
      </Link>
    </p>
  );
}
