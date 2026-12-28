"use client";

import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type {
  AdminOrgEvent,
  Applicant,
  OrganiserAdminActions,
  PayoutProblem,
} from "@/lib/moderation/organiser-types";
import { naira } from "@/lib/mixers/types";

const G = app.moderation.organisers;
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";

/** Design: Organisers (admins). Payouts that need a look first; then applications; approve, decline with a
 *  reason, remove; an organiser's events, and removing an event's check-ins if its code leaked. */
export function Organisers({
  initial,
  actions,
  payoutProblems = [],
}: {
  initial: Applicant[];
  actions: OrganiserAdminActions;
  payoutProblems?: PayoutProblem[];
}) {
  const [people, setPeople] = useState(initial);
  const refresh = async () => setPeople(await actions.list());
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-heading-l text-ink">{G.title}</h1>
        <p className="text-body-m text-ink-muted">{G.lead}</p>
      </div>
      {payoutProblems.length > 0 && <PayoutProblems items={payoutProblems} />}
      {people.length === 0 ? (
        <p className="text-body-m text-ink-muted">{G.none}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {people.map((p) => (
            <Row key={p.userId} p={p} actions={actions} onChange={refresh} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PayoutProblems({ items }: { items: PayoutProblem[] }) {
  const Y = G.payouts;
  return (
    <section
      aria-labelledby="payout-problems"
      className="flex flex-col gap-2 rounded-[4px] border-l-8 border-highlight bg-surface p-4 shadow-[0_1px_4px_rgba(46,10,20,0.1)]"
    >
      <h2 id="payout-problems" className="text-heading-m text-ink">
        {Y.title}
      </h2>
      <p className="text-body-s text-ink-muted">{Y.lead}</p>
      <ul className="flex flex-col gap-2">
        {items.map((x) => (
          <li key={x.reference} data-testid="payout-problem" className="flex flex-col">
            <span className="text-label-l break-words text-ink">
              {Y.row
                .replace("{organisation}", () => x.organisation ?? "—")
                .replace("{event}", () => x.eventName)
                .replace("{amount}", naira(x.amountKobo))}
            </span>
            <span className="text-body-s break-all text-ink-muted">
              {Y.detail.replace("{status}", Y.status[x.status]).replace("{reference}", x.reference)}
              {x.status !== "stuck" &&
                x.status !== "waiting" &&
                ` · ${Y.tries.replace("{attempts}", String(x.attempts))}`}
            </span>
            {x.reason && <span className="text-body-s text-ink">{Y.reasons[x.reason]}</span>}
            {x.failure && (
              <span className="text-body-s break-words text-ink">
                {Y.paystackSaid.replace("{message}", () => x.failure!)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row({
  p,
  actions,
  onChange,
}: {
  p: Applicant;
  actions: OrganiserAdminActions;
  onChange: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"decline" | "remove" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [events, setEvents] = useState<AdminOrgEvent[] | null>(null);
  const done = (r: { error?: string }) => {
    if (r.error) setError(r.error);
    else {
      setError(undefined);
      setMode(null);
      setReason("");
      void onChange();
    }
  };
  return (
    <li
      data-testid="organiser"
      className={cn(
        "flex flex-col gap-2 rounded-[4px] bg-surface p-4 shadow-[0_1px_4px_rgba(46,10,20,0.1)]",
        p.status === "pending" && "border-l-8 border-highlight",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-label-l text-ink">
          {p.organisation} <span className="text-body-s text-ink-muted">· {p.name}</span>
        </p>
        <span className="rounded-full bg-app px-2 py-0.5 text-label-s text-ink">{G[p.status]}</span>
      </div>
      <p className="text-body-s text-ink">
        {p.phone} ·{" "}
        <a
          href={p.link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ink-brand underline"
        >
          {p.link.replace(/^https:\/\//, "")}
        </a>
      </p>
      {p.status === "approved" && p.payoutsReady !== undefined && (
        <p className="text-body-s text-ink">{p.payoutsReady ? G.payoutsYes : G.payoutsNo}</p>
      )}
      {p.note && <p className="text-body-s text-ink-muted">{p.note}</p>}
      {p.reason && <p className="text-body-s text-ink-muted">{p.reason}</p>}
      <FormError message={error} />
      {mode && (
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {mode === "decline" ? G.reason : G.removeReason}
          <input
            className={input}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {p.status === "pending" && (
          <>
            <Button
              type="button"
              onClick={() => void actions.decide(p.userId, true, "").then(done)}
            >
              {G.approve}
            </Button>
            {mode === "decline" ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void actions.decide(p.userId, false, reason).then(done)}
              >
                {G.confirmDecline}
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => setMode("decline")}>
                {G.decline}
              </Button>
            )}
          </>
        )}
        {p.status === "approved" && (
          <>
            <Button
              type="button"
              variant="secondary"
              aria-expanded={events !== null}
              onClick={() => void actions.events(p.userId).then(setEvents)}
            >
              {G.events}
            </Button>
            {mode === "remove" ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => void actions.remove(p.userId, reason).then(done)}
              >
                {G.confirmRemove}
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={() => setMode("remove")}>
                {G.remove}
              </Button>
            )}
          </>
        )}
      </div>
      {events && (
        <ul className="flex flex-col gap-2 border-t border-dashed border-line pt-2">
          {events.length === 0 && <li className="text-body-s text-ink-muted">{G.noEvents}</li>}
          {events.map((e) => (
            <EventRow
              key={e.id}
              e={e}
              onRemove={(why) =>
                actions.removeCheckins(e.id, why).then(async (r) => {
                  if (!r.error) setEvents(await actions.events(p.userId));
                  return r;
                })
              }
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function EventRow({
  e,
  onRemove,
}: {
  e: AdminOrgEvent;
  onRemove: (why: string) => Promise<{ error?: string }>;
}) {
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState("");
  const [error, setError] = useState<string>();
  return (
    <li className="flex flex-col gap-2">
      <p className="text-body-s text-ink">
        <span className="text-label-m">{e.name}</span> · {lagosLabel(e.startsAt)} ·{" "}
        {G.checkins.replace("{n}", String(e.checkins))}
      </p>
      {asking && (
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {G.removeCheckinsReason}
          <input
            className={input}
            maxLength={300}
            value={why}
            onChange={(x) => setWhy(x.target.value)}
          />
        </label>
      )}
      <FormError message={error} />
      <Button
        type="button"
        variant="ghost"
        className="w-fit"
        onClick={() =>
          asking
            ? void onRemove(why).then((r) => {
                setError(r.error);
                if (!r.error) setAsking(false);
              })
            : setAsking(true)
        }
      >
        {asking ? G.confirmRemoveCheckins : G.removeCheckins}
      </Button>
    </li>
  );
}
