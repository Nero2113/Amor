import Link from "next/link";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { PERIODS, type Period, type SourceRow } from "@/lib/marketing/admin";

const S = app.moderation.sources;
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  });

/** Admins: how many members each tagged link brought, and how many finished their profile. */
export function Sources({
  rows,
  period,
  base,
}: {
  rows: SourceRow[];
  period: Period;
  base: string;
}) {
  const total = rows.reduce((n, r) => n + r.signups, 0);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-heading-l text-ink">{S.title}</h1>
        <p className="mt-1 max-w-[44rem] text-body-m text-ink-muted">{S.lead}</p>
      </div>
      <nav aria-label={S.title} className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`${base}?days=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={cn(
              "rounded-full border-2 px-4 py-2 text-label-m",
              p === period
                ? "border-ink-brand bg-ink-brand text-on-brand"
                : "border-line-subtle text-ink hover:border-ink-brand",
            )}
          >
            {S.periods[p]}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="w-fit rounded-[3px] bg-[#FFE7B8] px-3 py-3 sm:px-4 text-label-m text-ink">
          {S.empty}
        </p>
      ) : (
        <>
          <p className="text-label-m text-ink-muted">{S.total.replace("{n}", String(total))}</p>
          <div
            // Scrolls sideways on narrow screens; focusable so keyboard users can scroll it too
            // (the recommended pattern for a scrollable region, which axe checks for).
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            role="region"
            aria-label={S.title}
            className="overflow-x-auto rounded-[4px] bg-surface shadow-[0_2px_8px_rgba(46,10,20,0.1)] focus-visible:outline-3 focus-visible:outline-focus"
          >
            <table className="w-full text-left text-body-s">
              <thead className="text-label-s text-ink-muted">
                <tr className="border-b border-line-subtle">
                  <th scope="col" className="px-3 py-3 sm:px-4">
                    {S.source}
                  </th>
                  <th scope="col" className="px-3 py-3 sm:px-4 text-right">
                    {S.signups}
                  </th>
                  <th scope="col" className="px-3 py-3 sm:px-4 text-right">
                    {S.finished}
                  </th>
                  <th scope="col" className="hidden px-3 py-3 sm:px-4 text-right sm:table-cell">
                    {S.last}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.source} className="border-b border-line-subtle last:border-0">
                    <th scope="row" className="px-3 py-3 sm:px-4 font-bold text-ink">
                      {r.source}
                    </th>
                    <td className="px-3 py-3 sm:px-4 text-right text-ink tabular-nums">
                      {r.signups}
                    </td>
                    <td className="px-3 py-3 sm:px-4 text-right text-ink tabular-nums">
                      {r.finished}
                      <span className="ml-1 text-ink-muted">
                        ({Math.round((r.finished / Math.max(r.signups, 1)) * 100)}%)
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 sm:px-4 text-right text-ink-muted sm:table-cell">
                      {day(r.lastAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
