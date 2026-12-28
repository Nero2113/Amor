"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { SafetyButton, type SafetyActions } from "@/components/safety/SafetyButton";
import { Button, buttonClasses } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { naira } from "@/lib/mixers/types";
import {
  shareMessage,
  whatsappHref,
  type ChatPayRequest,
  type MyPayRequest,
  type PayKind,
} from "@/lib/payments/pay-for-me-core";
import type { CreatePayResult } from "@/lib/payments/pay-for-me";

const F = app.payForMe;
const fill = (s: string, name: string) => s.replaceAll("{name}", name);

/** What Pay for me saves through (design previews and tests can pass stand-ins). */
export type PayForMeActions = {
  create: (
    kind: PayKind,
    typeId: string,
    promo: string,
    matchId?: string | null,
  ) => Promise<CreatePayResult>;
  send: (id: string, matchId: string) => Promise<{ request?: MyPayRequest; error?: string }>;
  share: (id: string) => Promise<void>;
  cancel: (id: string) => Promise<{ error?: string }>;
  matches: () => Promise<{ matchId: string; name: string }[]>;
};

/** "Pay for me", next to the buy button: holds the picked ticket for someone else to pay. */
export function PayForMeButton({
  kind,
  typeId,
  promo = "",
  disabled,
  actions,
  onCreated,
  onError,
}: {
  kind: PayKind;
  typeId: string | null;
  promo?: string;
  disabled?: boolean;
  actions: PayForMeActions;
  onCreated: (r: MyPayRequest) => void;
  onError: (r: CreatePayResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={disabled || busy || !typeId}
      onClick={async () => {
        if (!typeId) return;
        setBusy(true);
        const r: CreatePayResult = await actions
          .create(kind, typeId, promo)
          .catch(() => ({ error: F.errors.failed }));
        setBusy(false);
        if (r.request) onCreated(r.request);
        else onError(r);
      }}
    >
      {F.button}
    </Button>
  );
}

/** My open request: the link to share (copy, WhatsApp), send it to a match, or cancel it. */
export function PayForMePanel({
  request: initial,
  eventName,
  actions,
  onCancelled,
}: {
  request: MyPayRequest;
  eventName: string;
  actions: PayForMeActions;
  onCancelled: () => void;
}) {
  const headingId = useId();
  const pickId = useId();
  const [request, setRequest] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<{ matchId: string; name: string }[] | null>(null);
  const [picked, setPicked] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const link =
    typeof window === "undefined"
      ? `/pay/${request.token}`
      : `${window.location.origin}/pay/${request.token}`;
  const text = shareMessage(F.shareText, {
    ticket: request.ticketName,
    event: eventName,
    link,
  });
  const shared = () => {
    if (request.shared) return;
    setRequest((r) => ({ ...r, shared: true }));
    void actions.share(request.id).catch(() => {});
  };

  return (
    <section
      aria-labelledby={headingId}
      data-testid="pay-for-me"
      className="flex flex-col gap-3 rounded-[4px] border-l-8 border-highlight bg-surface px-5 py-4 text-ink shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <h3 id={headingId} className="text-heading-s">
        {F.title}
      </h3>
      <p className="text-body-m">
        {F.waiting
          .replace("{amount}", naira(request.amountKobo))
          .replace("{ticket}", request.ticketName)}
      </p>
      <p className="text-body-s text-ink-muted">
        {F.heldUntil.replace("{time}", lagosLabel(request.expiresAt))}
      </p>
      <div className="flex flex-col gap-1">
        <p className="text-label-s text-ink-muted">{F.link}</p>
        <p data-testid="pay-link" className="font-mono text-body-s break-all">
          {link}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="gold"
          onClick={async () => {
            shared();
            await navigator.clipboard?.writeText(link).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? F.copied : F.copy}
        </Button>
        <a
          href={whatsappHref(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={shared}
          className={buttonClasses("secondary")}
        >
          {F.whatsapp}
        </a>
      </div>
      <p role="status" className="sr-only">
        {copied ? F.copied : ""}
      </p>

      {request.askedName || sentTo ? (
        <p className="text-body-s">{fill(F.sentTo, request.askedName ?? sentTo ?? "")}</p>
      ) : matches === null ? (
        <Button
          type="button"
          variant="ghost"
          className="self-start"
          onClick={async () => setMatches(await actions.matches().catch(() => []))}
        >
          {F.sendToMatch}
        </Button>
      ) : matches.length === 0 ? (
        <p className="text-body-s text-ink-muted">{F.noMatches}</p>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const to = matches.find((m) => m.matchId === picked);
            if (!to) return;
            setBusy(true);
            setError(undefined);
            const r = await actions.send(request.id, to.matchId).catch(() => ({
              error: F.errors.failed,
            }));
            setBusy(false);
            if (r.error) setError(r.error);
            else setSentTo(to.name);
          }}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor={pickId} className="text-label-s text-ink">
              {F.pickMatch}
            </label>
            <select
              id={pickId}
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
              className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m text-ink focus-visible:border-2 focus-visible:border-focus focus-visible:outline-none"
            >
              <option value="">—</option>
              {matches.map((m) => (
                <option key={m.matchId} value={m.matchId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="secondary" disabled={busy || !picked}>
            {F.send}
          </Button>
        </form>
      )}
      <FormError message={error} />
      <p className="text-body-s text-ink-muted">{F.onlyTicket}</p>
      <Button
        type="button"
        variant="ghost"
        className="self-start"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await actions.cancel(request.id).catch(() => ({ error: F.errors.failed }));
          setBusy(false);
          if (r.error) setError(r.error);
          else onCancelled();
        }}
      >
        {F.cancel}
      </Button>
    </section>
  );
}

/** A Pay for me request in a chat. The member sees theirs (and can cancel); the match sees the safety line, a
 *  "Pay for {name}" button to the link page, and can report it like a message. */
export function PayRequestCard({
  request,
  personId,
  onCancel,
  reportActions,
  onBlocked,
}: {
  request: ChatPayRequest;
  /** The member who asked (the other person in the chat), to block from the report sheet. */
  personId?: string | null;
  onCancel?: () => void;
  /** Reporting saves through report_pay_request (staff see which request it was). */
  reportActions?: SafetyActions;
  onBlocked?: () => void;
}) {
  const name = request.firstName;
  const paid = request.status === "paid";
  const href =
    request.kind === "event" ? `/events/${request.targetId}` : `/mixers/${request.targetId}`;
  return (
    <div
      data-testid="pay-request-card"
      role="group"
      aria-label={F.card.label}
      className="flex flex-col gap-2 rounded-[4px] border-l-8 border-highlight bg-surface px-4 py-3 text-ink shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <p className="text-label-l">{fill(request.mine ? F.card.mine : F.card.theirs, name)}</p>
      <p className="text-body-m break-words">
        {request.ticketName} · {request.eventName}
      </p>
      <p className="text-body-s text-ink-muted">
        {lagosLabel(request.startsAt)} · {request.venue}
      </p>
      <p className="text-label-m">{naira(request.amountKobo)}</p>
      {paid ? (
        <p className="text-label-m text-ink-brand">
          {request.mine ? F.card.paidMine : fill(F.card.paid, name)}
        </p>
      ) : request.mine ? (
        <div className="flex flex-wrap items-center gap-3">
          <Link href={href} className={buttonClasses("ghost")}>
            {F.card.open}
          </Link>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {F.cancel}
            </Button>
          )}
        </div>
      ) : (
        <>
          <p className="rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s">{fill(F.safety, name)}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button href={`/pay/${request.token}`} variant="gold">
              {fill(F.card.pay, name)}
            </Button>
            {reportActions && personId && (
              <SafetyButton
                person={{ id: personId, name }}
                actions={reportActions}
                onBlocked={onBlocked}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
