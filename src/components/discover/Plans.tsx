import Link from "next/link";
import app from "@/content/app.json";
import { cityText } from "@/lib/cities/copy";

const P = app.discover.plans;
const card =
  "group flex min-h-28 flex-1 flex-col gap-1 rounded-[4px] p-4 shadow-[0_3px_10px_rgba(46,10,20,0.14)] transition-transform hover:-rotate-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Dates and mixers, right on Discover: planning a date with a match, and what's on in your city. */
export function Plans({
  city,
  next,
}: {
  city: string;
  next?: { name: string; when: string } | null;
}) {
  return (
    <section aria-labelledby="plans-title" className="flex w-full flex-col gap-2">
      <h2 id="plans-title" className="text-heading-s text-ink">
        {P.title}
      </h2>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/chats?plan=1" className={`${card} -rotate-[0.6deg] bg-[#FFD9CC]`}>
          <span className="flex items-center gap-2 text-heading-s text-ink">
            <span aria-hidden="true">🍽️</span> {P.date}
          </span>
          <span className="text-body-s text-ink-muted">{P.dateBody}</span>
        </Link>
        <Link href="/events" className={`${card} rotate-[0.6deg] bg-[#FFE7B8]`}>
          <span className="flex items-center gap-2 text-heading-s text-ink">
            <span aria-hidden="true">🎟️</span> {P.mixer}
          </span>
          <span className="text-body-s text-ink-muted">{cityText(P.mixerBody, city)}</span>
          {next && (
            <span className="text-label-s text-ink-brand">
              {P.next.replace("{name}", next.name).replace("{when}", next.when)}
            </span>
          )}
        </Link>
      </div>
    </section>
  );
}
