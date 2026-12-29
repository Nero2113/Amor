"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import {
  PayForMeButton,
  PayForMePanel,
  type PayForMeActions,
} from "@/components/payments/PayForMe";
import { ChangeRefund, Ticket } from "@/components/tickets/Ticket";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { salesOpen } from "@/lib/events/buy";
import type { EventBuyActions, EventOrder, MyEventTicket, TicketOption } from "@/lib/events/types";
import type { MyPayRequest } from "@/lib/payments/pay-for-me-core";
import { naira } from "@/lib/mixers/types";
import { EventFacts, EventPoster, type EventLook } from "./EventView";

const B = app.events.buy;
const M = app.mixers;

export type EventPageEvent = EventLook & {
  id: string;
  /** Tickets and info elsewhere (not shown when it's What's on itself). */
  link: string | null;
};

/** Design: an organiser's event on Amor. The poster and details, then its tickets to pick (or, from the start,
 *  "Sales have closed"), the order with Paystack's fee on its own line, and once paid, the QR ticket. Before
 *  organiser tickets are in the database (`options` null) it shows the price and the organiser's link, as before. */
export function EventPage({
  event,
  options,
  ticket: initialTicket,
  paidRef,
  now,
  actions,
  payRequest: initialPayRequest = null,
  payActions,
  organiserSlug = null,
}: {
  event: EventPageEvent;
  /** The organiser's page (/o/<slug>), when they have one. */
  organiserSlug?: string | null;
  options: TicketOption[] | null;
  ticket: MyEventTicket | null;
  /** Back from Paystack: wait for the ticket (Paystack's confirmation reaches Amor in seconds). */
  paidRef: string | null;
  now: string;
  actions: EventBuyActions;
  /** My open Pay for me request for this event (someone else is to pay for my held ticket). */
  payRequest?: MyPayRequest | null;
  /** Pay for me (absent before it's in the database: no button then). */
  payActions?: PayForMeActions;
}) {
  const [ticket, setTicket] = useState(initialTicket);
  const [payRequest, setPayRequest] = useState(initialPayRequest);
  // Whether I hold a place (paying, or waiting for someone to pay): changes when I ask or cancel.
  const [holding, setHolding] = useState(() => !!options?.some((o) => o.mine));
  const [waitedLong, setWaitedLong] = useState(false);
  const [lateRefund, setLateRefund] = useState(false);
  const confirming = !!paidRef && !ticket && !lateRefund;

  useEffect(() => {
    if (!confirming) return;
    let live = true;
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (tries === 45) setWaitedLong(true);
      if (tries > 180) return clearInterval(t); // 6 minutes: the push tells them when it's ready
      void actions.payment(paidRef!).then((status) => {
        if (!live) return;
        // The last place went (or sales closed) before the payment arrived: it's being refunded.
        if (status && status !== "paid" && status !== "initiated") {
          setLateRefund(true);
          clearInterval(t);
          return;
        }
        void actions.ticket(event.id).then((found) => {
          if (live && found) {
            setTicket(found);
            clearInterval(t);
          }
        });
      });
    }, 2000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [confirming, actions, event.id, paidRef]);

  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-6 self-center">
      <header className="flex flex-col gap-3">
        <EventPoster e={event} className="max-w-[20rem] self-center" />
        <div className="flex flex-col gap-1">
          <h1 className="text-heading-l break-words text-ink lg:text-display-l">{event.name}</h1>
          <p className="text-body-m text-ink-muted">
            {[event.venue, event.area, lagosLabel(event.startsAt)].filter(Boolean).join(" · ")}
          </p>
          {event.organiser && (
            <p className="text-body-s text-ink-muted">
              {organiserSlug ? (
                <>
                  {B.byOrganiser.split("{organiser}")[0]}
                  <Link
                    href={`/o/${organiserSlug}`}
                    className="inline-flex min-h-11 items-center text-ink-brand underline decoration-dashed underline-offset-4"
                  >
                    {event.organiser}
                  </Link>
                  {B.byOrganiser.split("{organiser}")[1]}
                </>
              ) : (
                B.byOrganiser.replace("{organiser}", event.organiser)
              )}
            </p>
          )}
        </div>
        <EventFacts e={event} />
        {event.description && (
          <p className="text-body-m break-words whitespace-pre-line text-ink">
            {event.description}
          </p>
        )}
      </header>

      {confirming && (
        <p role="status" className="rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink">
          {waitedLong ? M.stillConfirming : M.confirming}
        </p>
      )}
      {lateRefund && (
        <p role="status" className="rounded-[3px] bg-[#FFD9CC] px-4 py-3 text-label-m text-ink">
          {M.lateRefund}
        </p>
      )}

      {ticket ? (
        <EventTicket ticket={ticket} now={now} actions={actions} onChange={setTicket} />
      ) : confirming || lateRefund ? null : options && options.length > 0 ? (
        <section aria-labelledby="event-tickets" className="flex flex-col gap-4">
          <h2 id="event-tickets" className="text-heading-m text-ink">
            {B.title}
          </h2>
          {!salesOpen(event.startsAt, now) ? (
            <div
              data-testid="sales-closed"
              className="rounded-[4px] bg-surface px-4 py-3 text-ink shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
            >
              <p className="text-label-l">{B.closed}</p>
              <p className="text-body-s text-ink-muted">{B.closedBody}</p>
            </div>
          ) : payRequest && payActions ? (
            <PayForMePanel
              request={payRequest}
              eventName={event.name}
              actions={payActions}
              onCancelled={() => {
                setPayRequest(null);
                setHolding(false);
              }}
            />
          ) : holding ? (
            <p className="text-body-m text-ink">{M.held}</p>
          ) : (
            <Buy
              options={options}
              actions={actions}
              payActions={payActions}
              onPayRequest={(r) => {
                setPayRequest(r);
                setHolding(true);
              }}
            />
          )}
          <p className="text-body-s text-ink-muted">{B.noRefunds}</p>
        </section>
      ) : (
        event.link && (
          <a
            href={event.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center self-start text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
          >
            {app.events.info} <span aria-hidden="true">&nbsp;↗</span>
          </a>
        )
      )}
    </div>
  );
}

/** Pick a type, an optional promo code, then the order: ticket, fee, total, and on to Paystack. */
function Buy({
  options,
  actions,
  payActions,
  onPayRequest,
}: {
  options: TicketOption[];
  actions: EventBuyActions;
  payActions?: PayForMeActions;
  onPayRequest: (r: MyPayRequest) => void;
}) {
  const pickId = useId();
  const [types, setTypes] = useState(options);
  const [picked, setPicked] = useState<string | null>(
    options.find((o) => o.placesLeft > 0)?.id ?? null,
  );
  const [promo, setPromo] = useState("");
  const [promoError, setPromoError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<EventOrder | null>(null);
  const chosen = types.find((t) => t.id === picked);

  if (order && chosen)
    return (
      <div
        data-testid="order"
        className="flex flex-col gap-3 rounded-[2px] border-y-4 border-dotted border-line bg-surface px-5 py-4 text-ink shadow-[0_3px_10px_rgba(46,10,20,0.1)]"
      >
        <h3 className="text-label-l">{B.order}</h3>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-body-s">
          <dt className="break-words">
            {B.ticket}: {chosen.name}
            {order.promo && (
              <span className="block text-ink-muted">
                {B.withCode.replace("{code}", order.promo)}
              </span>
            )}
          </dt>
          <dd className="text-right">{naira(order.priceKobo)}</dd>
          <dt>{B.fee}</dt>
          <dd className="text-right">{naira(order.feeKobo)}</dd>
          <dt className="font-bold">{B.total}</dt>
          <dd className="text-right font-bold">{naira(order.amountKobo)}</dd>
        </dl>
        <p className="text-body-s text-ink-muted">{B.held}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="gold" onClick={() => window.location.assign(order.url)}>
            {B.pay.replace("{amount}", naira(order.amountKobo))}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await actions.release(order.reference);
              setOrder(null);
              setBusy(false);
            }}
          >
            {B.change}
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!chosen) return;
        setBusy(true);
        setError(undefined);
        setPromoError(undefined);
        const r = await actions.checkout(chosen.id, promo);
        setBusy(false);
        if (r.order) return setOrder(r.order);
        if (r.soldOut) {
          setTypes((all) => all.map((t) => (t.id === chosen.id ? { ...t, placesLeft: 0 } : t)));
          setPicked(null);
        }
        if (r.promoError) setPromoError(r.error);
        else setError(r.error);
      }}
    >
      <p id={pickId} className="text-label-l text-ink">
        {B.pick}
      </p>
      <div role="radiogroup" aria-labelledby={pickId} className="flex flex-col gap-3">
        {types.map((t, i) => {
          const soldOut = t.placesLeft <= 0;
          return (
            <div
              key={t.id}
              data-testid="ticket-type"
              className={cn(
                "rounded-[6px] border-l-8 bg-surface shadow-[0_4px_14px_rgba(46,10,20,0.14)]",
                picked === t.id ? "border-ink-brand" : "border-accent",
                soldOut && "opacity-70",
                i % 2 ? "rotate-[0.3deg]" : "-rotate-[0.3deg]",
              )}
            >
              <label className="flex cursor-pointer items-start gap-3 p-4 has-[:disabled]:cursor-not-allowed">
                <input
                  type="radio"
                  name="ticket-type"
                  value={t.id}
                  checked={picked === t.id}
                  disabled={soldOut}
                  onChange={() => setPicked(t.id)}
                  className="mt-1 size-5 shrink-0 accent-[var(--color-ink-brand)]"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-heading-m break-words text-ink">{t.name}</span>
                    <span className="text-label-l text-ink">
                      {M.priceWithFee
                        .replace("{price}", naira(t.priceKobo))
                        .replace("{fee}", naira(t.amountKobo - t.priceKobo))}
                    </span>
                  </span>
                  {t.earlyUntil && (
                    <span className="text-body-s text-ink-muted">
                      {B.earlyUntil
                        .replace("{when}", lagosLabel(t.earlyUntil))
                        .replace("{price}", naira(t.regularPriceKobo))}
                    </span>
                  )}
                  {t.perks && <span className="text-body-s break-words text-ink">{t.perks}</span>}
                  {soldOut ? (
                    <span className="text-label-m text-danger">{B.soldOut}</span>
                  ) : (
                    t.placesLeft <= 10 && (
                      <span className="text-label-s text-ink-muted">
                        {B.left.replace("{n}", String(t.placesLeft))}
                      </span>
                    )
                  )}
                </span>
              </label>
            </div>
          );
        })}
      </div>
      <Input
        label={B.promo}
        value={promo}
        onChange={(e) => setPromo(e.target.value.toUpperCase())}
        error={promoError}
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={16}
        className="max-w-[16rem]"
      />
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="gold" disabled={busy || !chosen}>
          {B.continue}
        </Button>
        {payActions && (
          <PayForMeButton
            kind="event"
            typeId={chosen?.id ?? null}
            promo={promo}
            disabled={busy}
            actions={payActions}
            onCreated={onPayRequest}
            onError={(r) => {
              setError(undefined);
              setPromoError(undefined);
              if (r.soldOut && chosen) {
                setTypes((all) =>
                  all.map((t) => (t.id === chosen.id ? { ...t, placesLeft: 0 } : t)),
                );
                setPicked(null);
              }
              if (r.promoError) setPromoError(r.error);
              else setError(r.error);
            }}
          />
        )}
      </div>
      {payActions && <p className="text-body-s text-ink-muted">{app.payForMe.lead}</p>}
    </form>
  );
}

function EventTicket({
  ticket,
  now,
  actions,
  onChange,
}: {
  ticket: MyEventTicket;
  now: string;
  actions: EventBuyActions;
  onChange: (t: MyEventTicket) => void;
}) {
  // Offered once (date, time or venue changed); stays shown after asking, to say it's on its way.
  const [canRefund] = useState(
    () =>
      ticket.status === "paid" &&
      !ticket.scannedAt &&
      !!ticket.changeRefundUntil &&
      Date.parse(ticket.changeRefundUntil) > Date.parse(now),
  );
  return (
    <section aria-labelledby="ticket-title" className="flex flex-col gap-4">
      {canRefund && (
        <ChangeRefund
          until={ticket.changeRefundUntil}
          onRefund={async () => {
            const r = await actions.changeRefund(ticket.id);
            if (!r.error) onChange({ ...ticket, status: "refunded" });
            return r;
          }}
        />
      )}
      <Ticket
        headingId="ticket-title"
        kind={ticket.typeName}
        title={ticket.eventName}
        startsAt={ticket.startsAt}
        perks={ticket.perks ? [ticket.perks] : []}
        qrToken={ticket.status === "paid" ? ticket.qrToken : null}
        note={<TicketNote ticket={ticket} />}
      />
    </section>
  );
}

/** Removed, refunded or cancelled: one line on the ticket. */
export function TicketNote({ ticket }: { ticket: MyEventTicket }) {
  if (ticket.status === "removed") return <p className="text-label-m text-danger">{M.removed}</p>;
  if (ticket.status !== "refunded") return null;
  return (
    <p className="text-label-m text-ink">
      {ticket.eventStatus === "cancelled" ? B.cancelled : M.refunded}
    </p>
  );
}
