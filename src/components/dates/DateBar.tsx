import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { DatePlan } from "@/lib/dates/types";

const B = app.dates.bar;

/** The current date in one line under the chat header; tap to jump to its card. Never covers the chat. */
export function DateBar({ plan, onShow }: { plan: DatePlan; onShow: () => void }) {
  const chosen = plan.chosen ? plan.times[plan.chosen - 1] : undefined;
  const state =
    plan.status === "set" && chosen
      ? `${lagosLabel(chosen.startsAt)} · ${B.set}`
      : plan.proposerIsMe
        ? B.proposedMine.replace("{name}", plan.otherName)
        : B.proposedTheirs;
  return (
    <button
      type="button"
      data-testid="date-bar"
      onClick={onShow}
      aria-label={`${B.show}: ${plan.spot.name}, ${state}`}
      className="flex min-h-11 w-full items-center gap-2 border-b border-line bg-[#FFE7B8] px-4 py-1.5 text-left text-label-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.08)] hover:bg-[#FFDDA0] focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus"
    >
      <span aria-hidden="true">🍽️</span>
      <span className="min-w-0 flex-1 truncate">
        <b>{plan.spot.name}</b> · {state}
      </span>
      <span aria-hidden="true" className="text-ink-muted">
        ›
      </span>
    </button>
  );
}
