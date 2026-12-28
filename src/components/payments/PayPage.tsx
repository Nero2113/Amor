"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { naira } from "@/lib/mixers/types";
import { validPayerEmail, type PayStatus, type PayView } from "@/lib/payments/pay-for-me-core";

const F = app.payForMe;
const P = F.page;
const fill = (s: string, name: string) => s.replaceAll("{name}", name);

export type PayPageActions = {
  start: (token: string, email: string) => Promise<{ url?: string; error?: string; ended?: true }>;
  status: (token: string) => Promise<PayStatus | null>;
};

/**
 * Design: the Pay for me link, for anyone (no account needed). Only what the payer needs: the event, when and
 * where, the member's first name, the ticket and the total, with the safety line; an email for Paystack's receipt,
 * then Paystack. Back from Paystack it waits for the payment to land. A request that's over says so.
 */
export function PayPage({
  token,
  view,
  returned,
  actions,
}: {
  token: string;
  /** null: no such link. */
  view: PayView | null;
  /** Back from Paystack. */
  returned: boolean;
  actions: PayPageActions;
}) {
  const [status, setStatus] = useState<PayStatus | null>(view?.status ?? null);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [waitedLong, setWaitedLong] = useState(false);
  const confirming = returned && status === "open";

  useEffect(() => {
    if (!confirming) return;
    let live = true;
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (tries === 45) setWaitedLong(true);
      if (tries > 90) return clearInterval(t);
      void actions.status(token).then((s) => {
        if (live && s && s !== "open") {
          setStatus(s);
          clearInterval(t);
        }
      });
    }, 2000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [confirming, actions, token]);

  if (!view || status === "cancelled" || status === "expired")
    return (
      <Shell>
        <h1 className="text-heading-l text-ink">{P.ended}</h1>
        <p className="text-body-m text-ink">{P.endedBody}</p>
        <p className="text-body-s text-ink-muted">{P.about}</p>
      </Shell>
    );
  const name = view.firstName;
  if (status === "paid")
    return (
      <Shell>
        <h1 className="text-heading-l text-ink">{P.paid}</h1>
        <p role="status" className="text-body-m text-ink">
          {fill(P.paidBody, name)}
        </p>
        <p className="text-body-s text-ink-muted">{P.about}</p>
      </Shell>
    );

  return (
    <Shell>
      <h1 className="text-heading-l break-words text-ink">{fill(P.title, name)}</h1>
      <p className="text-body-m text-ink">{fill(P.lead, name)}</p>
      <p
        data-testid="pay-safety"
        className="rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink"
      >
        {fill(F.safety, name)}
      </p>
      <div className="flex flex-col gap-3 rounded-[2px] border-y-4 border-dotted border-line bg-surface px-5 py-4 text-ink shadow-[0_3px_10px_rgba(46,10,20,0.1)]">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-s">
          <dt className="text-ink-muted">{P.event}</dt>
          <dd className="break-words">{view.eventName}</dd>
          <dt className="text-ink-muted">{P.when}</dt>
          <dd>{lagosLabel(view.startsAt)}</dd>
          <dt className="text-ink-muted">{P.where}</dt>
          <dd className="break-words">{view.venue}</dd>
        </dl>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-body-s">
          <dt className="break-words">
            {P.ticket}: {view.ticketName}
          </dt>
          <dd className="text-right">{naira(view.priceKobo)}</dd>
          <dt>{P.fee}</dt>
          <dd className="text-right">{naira(view.feeKobo)}</dd>
          <dt className="font-bold">{P.total}</dt>
          <dd className="text-right font-bold">{naira(view.amountKobo)}</dd>
        </dl>
      </div>
      {confirming ? (
        <p role="status" className="rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink">
          {waitedLong ? app.mixers.stillConfirming : P.confirming}
        </p>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setError(undefined);
            setEmailError(undefined);
            if (!validPayerEmail(email)) return setEmailError(P.badEmail);
            setBusy(true);
            const r = await actions.start(token, email).catch(() => ({ error: F.errors.failed }));
            if ("url" in r && r.url) return window.location.assign(r.url);
            setBusy(false);
            if ("ended" in r && r.ended) setStatus("expired");
            else setError(r.error);
          }}
        >
          <Input
            label={P.email}
            hint={P.emailHint}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            maxLength={254}
          />
          <FormError message={error} />
          <Button type="submit" variant="gold" className="self-start" disabled={busy}>
            {P.pay.replace("{amount}", naira(view.amountKobo))}
          </Button>
        </form>
      )}
      <p className="text-body-s text-ink-muted">{F.onlyTicket}</p>
      <p className="text-body-s text-ink-muted">{P.refunds}</p>
      <p className="text-body-s text-ink-muted">{P.about}</p>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col items-center bg-app px-4 py-10">
      <div className="flex w-full max-w-[34rem] flex-col gap-5">
        <p className="text-heading-m text-ink-brand" aria-hidden="true">
          amor
        </p>
        {children}
      </div>
    </main>
  );
}
