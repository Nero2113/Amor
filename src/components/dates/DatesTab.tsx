import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { DatePlan } from "@/lib/dates/types";

const T = app.datesTab;
export type DateRow = { matchId: string; plan: DatePlan };
export type MatchRow = { matchId: string; name: string; photoUrl?: string };
const heading = "text-heading-m text-ink";
const row =
  "flex min-h-14 items-center gap-3 rounded-[4px] bg-surface px-4 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.12)] transition-transform hover:-rotate-[0.4deg] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** The Dates tab: your dates, planning one with a match, and the city's mixers and events. */
export function DatesTab({
  dates,
  matches,
  mixers,
  chatHref = (id) => `/chats/${id}`,
}: {
  dates: DateRow[];
  matches: MatchRow[];
  /** What's on (mixers first), embedded. */
  mixers: ReactNode;
  /** Where a match's chat lives (previews point at the sample chat). */
  chatHref?: (matchId: string) => string;
}) {
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-8 self-stretch lg:self-center">
      <div>
        <h1 className="text-heading-l text-ink lg:text-display-l">{T.title}</h1>
        <p className="text-body-m text-ink-muted">{T.lead}</p>
      </div>

      <section aria-labelledby="dates-yours" className="flex flex-col gap-3">
        <h2 id="dates-yours" className={heading}>
          {T.yours}
        </h2>
        {dates.length === 0 ? (
          <p className="text-body-m text-ink-muted">{T.none}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {dates.map(({ matchId, plan }) => {
              const chosen = plan.chosen ? plan.times[plan.chosen - 1] : undefined;
              return (
                <li key={plan.id}>
                  <Link href={chatHref(matchId)} className={`${row} bg-[#FFD9CC]`}>
                    <span aria-hidden="true" className="text-heading-m">
                      🍽️
                    </span>
                    <span className="flex flex-col">
                      <span className="text-label-m text-ink">
                        {T.with.replace("{name}", plan.otherName)}
                      </span>
                      <span className="text-body-s text-ink-muted">
                        {plan.spot.name} · {chosen ? lagosLabel(chosen.startsAt) : T.waiting}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="dates-plan" className="flex flex-col gap-3">
        <h2 id="dates-plan" className={heading}>
          {T.plan}
        </h2>
        {matches.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-body-m text-ink-muted">
              {dates.length ? T.allPlanned : T.noMatches}
            </p>
            <Button href="/discover" variant="secondary">
              {T.findPeople}
            </Button>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {matches.map((m) => (
              <li key={m.matchId}>
                <Link href={`${chatHref(m.matchId)}?plan=1`} className={row}>
                  {m.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.photoUrl} alt="" className="size-11 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="size-11 rounded-full bg-app" />
                  )}
                  <span className="text-label-m text-ink">
                    {T.planWith.replace("{name}", m.name)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="dates-mixers" className="flex flex-col gap-3">
        <h2 id="dates-mixers" className={heading}>
          {T.mixers}
        </h2>
        {mixers}
      </section>
    </div>
  );
}
