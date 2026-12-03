"use client";

import { Button, buttonClasses } from "@/components/ui/Button";
import app from "@/content/app.json";
import { directionsLink, shareText, whatsappLink } from "@/lib/dates/share";
import { lagosLabel } from "@/lib/dates/times";
import type { DatePlan } from "@/lib/dates/types";
import { SpotDoodle } from "./SpotDoodle";
import { SpotLinks, tripLine } from "./SpotList";

const D = app.dates;
const KIND = D.kinds as Record<string, string>;

/** Design: the date plan, pinned at the top of the chat like a taped ticket. */
export function DateCard({
  plan,
  busy,
  onPick,
  onSuggest,
  onCancel,
}: {
  plan: DatePlan;
  busy?: boolean;
  onPick?: (position: number) => void;
  onSuggest?: () => void;
  onCancel?: () => void;
}) {
  const theirTurn = plan.status === "proposed" && !plan.proposerIsMe && plan.canAct;
  const set = plan.status === "set";
  const chosenTime = set && plan.chosen ? plan.times[plan.chosen - 1] : undefined;
  return (
    <section
      data-testid="date-card"
      aria-label={D.card.title}
      className="relative mx-1 mb-3 -rotate-[0.4deg] rounded-[4px] border-l-8 border-highlight bg-surface px-4 py-3 shadow-[0_4px_14px_rgba(46,10,20,0.14)]"
    >
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 h-4 w-14 -translate-x-1/2 rotate-2 bg-highlight/70"
      />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-label-s text-ink-muted">
            <span aria-hidden="true">📌 </span>
            {set ? D.card.set : D.card.title}
          </p>
          {set && chosenTime && (
            <p className="text-label-l text-ink-brand">
              {D.card.setFor
                .replace("{time}", lagosLabel(chosenTime.startsAt))
                .replace("{name}", plan.otherName)}
            </p>
          )}
          <p className="text-heading-s text-ink">{plan.spot.name}</p>
          <p className="text-body-s text-ink-muted">
            {KIND[plan.spot.kind] ?? plan.spot.kind} · {plan.spot.area}
            {plan.spot.address ? ` · ${plan.spot.address}` : ""}
          </p>
          {tripLine(plan.spot, plan.otherName) && (
            <p className="text-body-s text-ink">{tripLine(plan.spot, plan.otherName)}</p>
          )}
        </div>
        <SpotDoodle kind={plan.spot.kind} tilt={5} className="size-20" />
      </div>
      <SpotLinks spot={plan.spot} />
      {theirTurn && <p className="mt-2 text-label-m text-ink">{D.card.pickHint}</p>}
      {plan.spotChanged && (
        <p role="note" className="mt-2 rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink">
          {D.card.spotChanged}
        </p>
      )}
      {!plan.canAct && <p className="mt-2 text-body-s text-ink-muted">{D.card.readOnly}</p>}
      {set && chosenTime && (
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={directionsLink(plan.spot.lat, plan.spot.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("secondary", "md")}
          >
            <span aria-hidden="true">🧭</span> {D.card.directions}
          </a>
          <a
            href={whatsappLink(
              shareText({
                otherFirstName: plan.otherName,
                spotName: plan.spot.name,
                address: plan.spot.address,
                area: plan.spot.area,
                startsAt: chosenTime.startsAt,
                endsAt: chosenTime.endsAt,
              }),
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("gold", "md")}
          >
            <span aria-hidden="true">💬</span> {D.card.tellFriend}
          </a>
        </div>
      )}
      {set && chosenTime && <p className="mt-2 text-body-s text-ink-muted">{D.card.friendNote}</p>}
      {!set && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {plan.times.map((t, i) => (
            <li key={t.startsAt}>
              {theirTurn ? (
                <Button
                  type="button"
                  variant="gold"
                  disabled={busy}
                  onClick={() => onPick?.(i + 1)}
                >
                  {lagosLabel(t.startsAt)}
                </Button>
              ) : (
                <span className="inline-block rounded-full bg-app px-3 py-1 text-label-m text-ink">
                  {lagosLabel(t.startsAt)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {plan.status === "proposed" && plan.proposerIsMe && (
        <p className="mt-2 text-body-s text-ink-muted">
          {D.card.waiting.replace("{name}", plan.otherName)}
        </p>
      )}
      {plan.canAct && (
        <div className="mt-3 flex flex-wrap gap-2">
          {theirTurn && (
            <Button type="button" variant="secondary" disabled={busy} onClick={onSuggest}>
              {D.card.suggestChanges}
            </Button>
          )}
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            {D.card.cancel}
          </Button>
        </div>
      )}
    </section>
  );
}
