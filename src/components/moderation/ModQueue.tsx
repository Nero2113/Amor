import Link from "next/link";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { timeLeft } from "@/lib/chats/time";
import type { QueueItem } from "@/lib/moderation/types";

const M = app.moderation;
const span = (from: Date, to: string) => timeLeft(to, from).replace(/ left$/, "");

/** Design: the moderation queue. Urgent reports first (1-hour target), then oldest (24 hours);
 *  each shows how long is left, or how overdue it is, in red. */
export function ModQueue({ items, now }: { items: QueueItem[]; now: Date }) {
  if (!items.length) return <p className="text-body-m text-ink-muted">{M.empty}</p>;
  return (
    <ul aria-label={M.queue} className="flex flex-col gap-2">
      {items.map((r) => (
        <li key={r.reportId}>
          <Link
            href={`/moderation/reports/${r.reportId}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[4px] bg-surface px-4 py-3 shadow-[0_2px_6px_rgba(46,10,20,0.1)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {r.urgent && (
              <span className="rounded-full bg-[#B42318] px-2 py-0.5 text-label-s text-white">
                {M.urgent}
              </span>
            )}
            <span className="text-heading-s text-ink">
              <span className="sr-only">{M.open.replace("{name}", "")}</span>
              {r.reportedName}
            </span>
            <span className="text-body-s text-ink-muted">
              {app.safety.reasons[r.reason as keyof typeof app.safety.reasons] ?? r.reason}
            </span>
            {r.earlierReports > 0 && (
              <span className="text-label-s text-ink-muted">
                {M.earlier.replace("{n}", String(r.earlierReports))}
              </span>
            )}
            <span
              data-testid="due"
              className={cn(
                "ml-auto text-label-m",
                r.overdue ? "text-[#B42318]" : "text-ink-muted",
              )}
            >
              {r.overdue
                ? M.overdue.replace("{time}", span(new Date(r.dueAt), now.toISOString()))
                : M.due.replace("{time}", timeLeft(r.dueAt, now))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
