"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import {
  naira,
  type Guest,
  type MixerActions,
  type MixerClass,
  type MixerSummary,
  type MyTicket,
  type SitRequest,
} from "@/lib/mixers/types";
import { ChangeRefund, Ticket } from "@/components/tickets/Ticket";
import {
  PayForMeButton,
  PayForMePanel,
  type PayForMeActions,
} from "@/components/payments/PayForMe";
import type { MyPayRequest } from "@/lib/payments/pay-for-me-core";

const M = app.mixers;
const V = M.vip;

/** Design: an Amor Mixer (scrapbook). The evening as a stamped flyer, its ticket classes as tickets to pick,
 *  then your own printed ticket with its QR stub; VIPs see who's coming and can ask to sit with someone. */
export function MixerPage({
  mixer,
  classes: initialClasses,
  ticket: initialTicket,
  paidRef,
  guests: initialGuests,
  requests: initialRequests,
  actions,
  now,
  early = null,
  payRequest: initialPayRequest = null,
  payActions,
}: {
  mixer: MixerSummary;
  classes: MixerClass[];
  ticket: MyTicket | null;
  /** Back from Paystack: wait for the ticket (Paystack's confirmation reaches Amor in seconds). */
  paidRef: string | null;
  guests: Guest[];
  requests: SitRequest[];
  actions: MixerActions;
  now: string;
  /** Amor Plus early access: when the general sale opens (if it hasn't yet), and whether I have Plus. */
  early?: { until: string; plus: boolean } | null;
  /** My open Pay for me request for this mixer (someone else is to pay for my held ticket). */
  payRequest?: MyPayRequest | null;
  /** Pay for me (absent before it's in the database: no button then). */
  payActions?: PayForMeActions;
}) {
  const waiting = !!early && !early.plus && Date.parse(early.until) > Date.parse(now);
  const [classes, setClasses] = useState(initialClasses);
  const [ticket, setTicket] = useState(initialTicket);
  const [waitedLong, setWaitedLong] = useState(false);
  const [lateRefund, setLateRefund] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string | null>(null);
  const [payRequest, setPayRequest] = useState(initialPayRequest);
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
        // The place went before the payment arrived: it's being refunded.
        if (status && status !== "paid" && status !== "initiated") {
          setLateRefund(true);
          clearInterval(t);
          return;
        }
        void actions.ticket(mixer.id).then((found) => {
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
  }, [confirming, actions, mixer.id, paidRef]);

  const setState = (id: string, state: MixerClass["state"]) =>
    setClasses((all) => all.map((c) => (c.id === id ? { ...c, state } : c)));

  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-6 self-center">
      <header className="relative -rotate-[0.4deg] rounded-[4px] bg-ink-brand px-5 py-5 text-app shadow-[0_6px_18px_rgba(46,10,20,0.25)]">
        <span className="absolute -top-3 right-4 rotate-3 rounded-[3px] bg-[#FFD66B] px-3 py-1 text-label-s text-ink shadow">
          {M.badge}
        </span>
        <h1 className="text-heading-l lg:text-display-l">{mixer.name}</h1>
        <p className="text-body-m opacity-90">
          {mixer.venue} · {mixer.area}
        </p>
        <p className="text-label-l">{lagosLabel(mixer.startsAt)}</p>
      </header>

      {(mixer.photos?.length ?? 0) > 0 && (
        <ul
          aria-label={mixer.name}
          // Scrolls sideways on phones: focusable so it can be scrolled from a keyboard (axe).
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-1 pb-3 lg:mx-0 lg:px-0"
        >
          {mixer.photos!.map((p, i) => (
            <li
              key={p.id}
              data-testid="mixer-photo"
              className={cn(
                "w-[min(78vw,20rem)] shrink-0 snap-start bg-white p-2 pb-6 shadow-[0_6px_16px_rgba(46,10,20,0.18)]",
                i % 2 ? "rotate-[1.2deg]" : "-rotate-[1.2deg]",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={M.picture.replace("{n}", String(i + 1)).replace("{mixer}", mixer.name)}
                className="aspect-[4/3] w-full object-cover"
              />
            </li>
          ))}
        </ul>
      )}
      {mixer.description && (
        <section
          data-testid="mixer-about"
          aria-labelledby="mixer-about"
          className="flex flex-col gap-2"
        >
          <h2 id="mixer-about" className="text-heading-m text-ink">
            {M.about}
          </h2>
          {mixer.description
            .split(/\n\s*\n/)
            .filter((para) => para.trim())
            .map((para, i) => (
              <p key={i} className="text-body-m break-words whitespace-pre-line text-ink">
                {para.trim()}
              </p>
            ))}
        </section>
      )}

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
      <FormError message={error} />

      {ticket ? (
        <TicketView
          ticket={ticket}
          actions={actions}
          now={now}
          onChange={setTicket}
          // Only worth asking when someone at this mixer could actually see you.
          hasVip={classes.some((c) => c.vipSee || c.vipSit)}
        />
      ) : (
        !confirming &&
        !lateRefund && (
          <>
            {early && Date.parse(early.until) > Date.parse(now) && (
              <div
                data-testid="early-access"
                className="flex flex-col gap-1 rounded-[4px] bg-[#FFE7B8] px-4 py-3 text-ink shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
              >
                <p className="text-label-l">
                  {early.plus
                    ? app.mixers.early.plusTitle
                    : app.mixers.early.waitTitle.replace("{when}", lagosLabel(early.until))}
                </p>
                <p className="text-body-s">
                  {early.plus
                    ? app.mixers.early.plusBody.replace("{when}", lagosLabel(early.until))
                    : app.mixers.early.waitBody}
                </p>
                {!early.plus && (
                  <Link
                    href="/plus?from=mixers"
                    className="inline-flex min-h-11 items-center self-start text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
                  >
                    {app.mixers.early.getPlus}
                  </Link>
                )}
              </div>
            )}
            {payRequest && payActions && (
              <PayForMePanel
                request={payRequest}
                eventName={mixer.name}
                actions={payActions}
                onCancelled={() => {
                  setState(payRequest.typeId, "available");
                  setPayRequest(null);
                }}
              />
            )}
            <p className="text-body-m text-ink-muted">{M.lead}</p>
            <ul className="flex flex-col gap-4">
              {classes.map((c, i) => (
                <li
                  key={c.id}
                  data-testid="class"
                  className={cn(
                    "flex flex-col gap-2 rounded-[6px] border-l-8 bg-surface p-4 shadow-[0_4px_14px_rgba(46,10,20,0.14)]",
                    c.vipSee || c.vipSit ? "border-[#E8A23A]" : "border-accent",
                    i % 2 ? "rotate-[0.4deg]" : "-rotate-[0.4deg]",
                  )}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-heading-m text-ink">{c.name}</h2>
                    <p className="text-label-l text-ink">
                      {M.priceWithFee
                        .replace("{price}", naira(c.priceKobo))
                        .replace("{fee}", naira(c.amountKobo - c.priceKobo))}
                    </p>
                  </div>
                  {c.perks.length > 0 && (
                    <>
                      <p className="text-label-s text-ink-muted">{M.perks}</p>
                      <ul className="flex list-disc flex-col gap-0.5 pl-5 text-body-s text-ink">
                        {c.perks.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <ClassAction
                    c={c}
                    busy={busy === c.id || waiting}
                    onBuy={async () => {
                      setBusy(c.id);
                      setError(undefined);
                      const r = await actions.checkout(c.id);
                      if (r.url) window.location.assign(r.url);
                      else {
                        if (r.full) setState(c.id, "full");
                        if (r.error) setError(r.error);
                        setBusy(null);
                      }
                    }}
                    onJoin={async () => {
                      setBusy(c.id);
                      const r = await actions.joinWaitlist(c.id);
                      if (r.error) setError(r.error);
                      else setState(c.id, "waiting");
                      setBusy(null);
                    }}
                    onLeave={async () => {
                      setBusy(c.id);
                      const r = await actions.leaveWaitlist(c.id);
                      if (r.error) setError(r.error);
                      else setState(c.id, "full");
                      setBusy(null);
                    }}
                    waitingForPayer={payRequest?.typeId === c.id}
                    payForMe={
                      payActions &&
                      !payRequest && (
                        <PayForMeButton
                          kind="mixer"
                          typeId={c.id}
                          disabled={busy === c.id || waiting}
                          actions={payActions}
                          onCreated={(r) => {
                            setError(undefined);
                            setState(c.id, "mine");
                            setPayRequest(r);
                          }}
                          onError={(r) => {
                            if (r.soldOut) setState(c.id, "full");
                            setError(r.error);
                          }}
                        />
                      )
                    }
                  />
                </li>
              ))}
            </ul>
            <p className="text-body-s text-ink-muted">{M.noRefunds}</p>
          </>
        )
      )}

      {ticket?.status === "paid" && ticket.vipSee && (
        <WhosComing
          mixerId={mixer.id}
          initial={initialGuests}
          vipSit={ticket.vipSit}
          actions={actions}
        />
      )}
      {ticket?.status === "paid" && initialRequests.length > 0 && (
        <Requests initial={initialRequests} actions={actions} />
      )}
    </div>
  );
}

function ClassAction({
  c,
  busy,
  onBuy,
  onJoin,
  onLeave,
  payForMe,
  waitingForPayer = false,
}: {
  c: MixerClass;
  busy: boolean;
  onBuy: () => void;
  onJoin: () => void;
  onLeave: () => void;
  /** "Pay for me", next to "Get a ticket". */
  payForMe?: ReactNode;
  /** Held for someone else to pay (Pay for me). */
  waitingForPayer?: boolean;
}) {
  if (c.state === "mine")
    return <p className="text-body-s text-ink">{waitingForPayer ? app.payForMe.title : M.held}</p>;
  if (c.state === "waiting")
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-body-s text-ink">{M.waiting}</p>
        <Button type="button" variant="ghost" disabled={busy} onClick={onLeave}>
          {M.leave}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      {c.state === "offered" && c.offerUntil && (
        <p className="text-label-m text-ink">
          {M.offered.replace("{time}", lagosLabel(c.offerUntil))}
        </p>
      )}
      {c.state === "full" ? (
        <Button type="button" variant="secondary" disabled={busy} onClick={onJoin}>
          {M.join}
        </Button>
      ) : (
        <>
          <Button type="button" variant="gold" disabled={busy} onClick={onBuy}>
            {M.buy}
          </Button>
          {payForMe}
        </>
      )}
      <span className="text-body-s text-ink-muted">
        {M.youPay.replace("{amount}", naira(c.amountKobo))}
      </span>
    </div>
  );
}

function TicketView({
  ticket,
  actions,
  now,
  onChange,
  hasVip,
}: {
  ticket: MyTicket;
  actions: MixerActions;
  now: string;
  onChange: (t: MyTicket) => void;
  hasVip: boolean;
}) {
  // Offered once (date, time or venue changed); stays shown after asking, to say it's on its way.
  const [canRefund] = useState(
    () =>
      ticket.status === "paid" &&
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
        kind={ticket.className}
        title={ticket.mixerName}
        startsAt={ticket.startsAt}
        perks={ticket.perks}
        qrToken={ticket.status === "paid" ? ticket.qrToken : null}
        note={
          <>
            {ticket.status === "removed" && <p className="text-label-m text-danger">{M.removed}</p>}
            {ticket.status === "refunded" && (
              <p className="text-label-m text-ink">
                {ticket.mixerStatus === "cancelled" ? M.cancelled : M.refunded}
              </p>
            )}
          </>
        }
      />
      {ticket.status === "paid" && hasVip && <VipSwitch ticket={ticket} actions={actions} />}
    </section>
  );
}

function VipSwitch({ ticket, actions }: { ticket: MyTicket; actions: MixerActions }) {
  const [on, setOn] = useState(ticket.showToVip);
  return (
    <div className="flex items-start gap-3 rounded-[3px] bg-surface p-4">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={M.showToVip}
        onClick={() => {
          const next = !on;
          setOn(next);
          void actions.setShowToVip(ticket.id, next).then((r) => r.error && setOn(!next));
        }}
        className={cn(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
          on ? "bg-ink-brand" : "bg-line",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1 size-5 rounded-full bg-white shadow transition-[left]",
            on ? "left-6" : "left-1",
          )}
        />
      </button>
      <div>
        <p className="text-label-m text-ink">{M.showToVip}</p>
        <p className="text-body-s text-ink-muted">{M.showToVipHint}</p>
      </div>
    </div>
  );
}

function Face({ url, name }: { url: string | null; name: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      className="size-14 shrink-0 rounded-[3px] bg-white object-cover p-1 shadow"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 items-center justify-center rounded-[3px] bg-[#FFE7B8] text-heading-m text-ink shadow"
    >
      {name.slice(0, 1)}
    </span>
  );
}

function WhosComing({
  mixerId,
  initial,
  vipSit,
  actions,
}: {
  mixerId: string;
  initial: Guest[];
  vipSit: boolean;
  actions: MixerActions;
}) {
  const [guests, setGuests] = useState(initial);
  const [error, setError] = useState<string>();
  const asked = guests.filter((g) => g.request !== "none").length;
  return (
    <section aria-labelledby="whos-coming" className="flex flex-col gap-3">
      <div>
        <h2 id="whos-coming" className="text-heading-m text-ink">
          {V.title}
        </h2>
        <p className="text-body-s text-ink-muted">{V.lead}</p>
      </div>
      {guests.length === 0 ? (
        <p className="text-body-m text-ink-muted">{V.none}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {guests.map((g) => (
            <li
              key={g.id}
              data-testid="guest"
              className="flex items-center gap-3 rounded-[4px] bg-surface p-3 shadow-sm"
            >
              <Face url={g.photoUrl} name={g.firstName} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-label-l text-ink">
                  {g.firstName}, {g.age}
                </p>
                {g.request === "yes" ? (
                  <p className="text-body-s text-ink-brand">{V.accepted}</p>
                ) : g.request === "pending" ? (
                  <p className="text-body-s text-ink-muted">{V.asked}</p>
                ) : (
                  vipSit && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="self-start"
                      disabled={asked >= 3}
                      onClick={() =>
                        void actions.askToSit(mixerId, g.id).then((r) => {
                          if (r.error) setError(r.error);
                          else
                            setGuests((all) =>
                              all.map((x) => (x.id === g.id ? { ...x, request: "pending" } : x)),
                            );
                        })
                      }
                    >
                      {V.ask.replace("{name}", g.firstName)}
                    </Button>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {vipSit && <p className="text-body-s text-ink-muted">{V.limitNote}</p>}
      <FormError message={error} />
    </section>
  );
}

function Requests({ initial, actions }: { initial: SitRequest[]; actions: MixerActions }) {
  const [requests, setRequests] = useState(initial);
  const answer = (id: string, yes: boolean) =>
    void actions
      .answerSit(id, yes)
      .then(
        (r) =>
          !r.error &&
          setRequests((all) =>
            all.map((x) => (x.id === id ? { ...x, status: yes ? "yes" : "no" } : x)),
          ),
      );
  return (
    <section aria-labelledby="sit-requests" className="flex flex-col gap-3">
      <h2 id="sit-requests" className="text-heading-m text-ink">
        {V.requestsTitle}
      </h2>
      <ul className="flex flex-col gap-3">
        {requests.map((r) => (
          <li
            key={r.id}
            data-testid="sit-request"
            className="flex items-center gap-3 rounded-[4px] bg-[#FFF8EC] p-3 shadow-sm"
          >
            <Face url={r.photoUrl} name={r.firstName} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-body-m text-ink">
                {V.request.replace("{name}", r.firstName).replace("{age}", String(r.age))}
              </p>
              {r.status === "pending" ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="gold" onClick={() => answer(r.id, true)}>
                    {V.yes}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => answer(r.id, false)}>
                    {V.no}
                  </Button>
                </div>
              ) : (
                <p role="status" className="text-body-s text-ink">
                  {r.status === "yes" ? V.saidYes : V.saidNo}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
