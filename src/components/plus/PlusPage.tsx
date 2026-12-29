"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { naira } from "@/lib/mixers/types";
import type { PlusActions, PlusOffer, PlusStatus } from "@/lib/plus/types";

const P = app.plus;

/** Design: Amor Plus. A gold membership card (scrapbook): what it adds, your Plus, and the two ways to pay. */
export function PlusPage({
  status: initial,
  offer,
  paidRef,
  actions,
  closedCity = null,
  from = null,
  extra,
}: {
  status: PlusStatus;
  offer: PlusOffer;
  /** Back from Paystack: wait for the payment to be confirmed. */
  paidRef: string | null;
  actions: PlusActions;
  /** The member's city hasn't opened: no new Plus (an existing membership carries on). */
  closedCity?: string | null;
  /** Where they tapped through from (e.g. "extend"): that perk is highlighted. */
  from?: string | null;
  /** Extra Super Likes (for everyone), shown under Plus. */
  extra?: ReactNode;
}) {
  const cameFor =
    from && from !== "title" && from in P.cameFor
      ? P.cameFor[from as keyof typeof P.cameFor]
      : null;
  const [status, setStatus] = useState(initial);
  const [waiting, setWaiting] = useState(!!paidRef);
  const [cancelled, setCancelled] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!waiting || !paidRef) return;
    let live = true;
    let tries = 0;
    const t = setInterval(() => {
      if (++tries > 90) {
        clearInterval(t);
        return;
      }
      void actions.payment(paidRef).then(async (s) => {
        if (!live || !s || s === "initiated") return;
        clearInterval(t);
        if (s === "paid") setStatus(await actions.status());
        else setError(P.notPaid);
        setWaiting(false);
      });
    }, 2000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [waiting, paidRef, actions]);

  const pay = async (auto: boolean) => {
    setBusy(true);
    setError(undefined);
    const r = await actions.checkout(auto);
    if (r.url) window.location.assign(r.url);
    else {
      setError(r.error);
      setBusy(false);
    }
  };
  const until = status.endsAt ? lagosLabel(status.endsAt) : "";
  const showBuy =
    !waiting &&
    (!status.active || !status.autoRenew || status.inGrace) &&
    (!closedCity || status.active);

  return (
    <div className="flex w-full max-w-[40rem] flex-col gap-6 self-center">
      <header className="relative -rotate-[0.5deg] overflow-hidden rounded-[6px] bg-[linear-gradient(135deg,#FFD66B_0%,#E8A23A_55%,#B5651D_100%)] px-5 py-6 text-ink shadow-[0_8px_22px_rgba(46,10,20,0.25)]">
        <span aria-hidden="true" className="absolute top-3 right-4 text-heading-l opacity-60">
          ✦
        </span>
        <h1 className="text-heading-l lg:text-display-l">{P.title}</h1>
        <p className="mt-1 max-w-[30rem] text-body-m">{P.lead}</p>
        {cameFor && (
          <p
            data-testid="plus-came-for"
            className="mt-3 inline-block -rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-1 text-label-m text-[#2E0A14]"
          >
            ✨ {P.cameFor.title.replace("{perk}", cameFor)}
          </p>
        )}
        <ul data-testid="plus-perks" className="mt-3 flex flex-col gap-1 text-label-m">
          {P.perks.map((perk) => (
            <li key={perk}>
              <span aria-hidden="true">♥ </span>
              {perk}
            </li>
          ))}
        </ul>
      </header>

      {waiting && (
        <p role="status" className="rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink">
          {P.confirming}
        </p>
      )}
      <FormError message={error} />

      {status.active && (
        <section
          data-testid="plus-status"
          className="flex flex-col gap-2 rounded-[4px] bg-surface p-4 shadow-sm"
        >
          <p className="text-label-l text-ink">
            {P.activeShort} <span aria-hidden="true">✨</span>
          </p>
          {status.inGrace ? (
            <p className="text-body-s text-danger">
              {P.grace.replace("{date}", lagosLabel(status.graceUntil!))}
            </p>
          ) : cancelled ? (
            <p role="status" className="text-body-s text-ink">
              {P.cancelled.replace("{date}", until)}
            </p>
          ) : status.autoRenew && status.cardLabel ? (
            <p className="text-body-s text-ink">
              {P.renews.replace("{date}", until).replace("{card}", status.cardLabel)}
            </p>
          ) : status.cardRefused ? (
            <p className="text-body-s text-ink">{P.nonReusable.replace("{date}", until)}</p>
          ) : (
            <p className="text-body-s text-ink">{P.until.replace("{date}", until)}</p>
          )}
          {status.autoRenew &&
            (asking ? (
              <div className="flex flex-col gap-2 rounded-[3px] bg-[#FFD9CC] p-3">
                <p className="text-body-s text-ink">{P.cancelNote.replace("{date}", until)}</p>
                <Button
                  type="button"
                  variant="secondary"
                  className="self-start"
                  onClick={() =>
                    void actions.cancel().then(async (r) => {
                      if (r.error) return setError(r.error);
                      setStatus(await actions.status());
                      setCancelled(true);
                      setAsking(false);
                    })
                  }
                >
                  {P.cancelConfirm}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="self-start"
                onClick={() => setAsking(true)}
              >
                {P.cancel}
              </Button>
            ))}
        </section>
      )}

      {closedCity && !status.active && (
        <p role="status" className="rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink">
          {app.cities.waiting.plus.replace("{city}", closedCity)}
        </p>
      )}
      {showBuy && (
        <section
          aria-labelledby="plus-buy"
          className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-sm"
        >
          <h2 id="plus-buy" className="text-heading-m text-ink">
            {status.active ? P.payAgain : P.title}
          </h2>
          <p data-testid="plus-price" className="text-label-l text-ink">
            {P.price
              .replace("{price}", naira(offer.priceKobo))
              .replace("{fee}", naira(offer.amountKobo - offer.priceKobo))}
          </p>
          <div className="flex flex-col gap-1">
            <Button
              type="button"
              variant="gold"
              className="self-start"
              disabled={busy}
              onClick={() => void pay(true)}
            >
              {status.inGrace ? P.updateCard : P.auto}
            </Button>
            <p className="text-body-s text-ink-muted">{P.autoHint}</p>
          </div>
          <div className="flex flex-col gap-1">
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              disabled={busy}
              onClick={() => void pay(false)}
            >
              {P.once}
            </Button>
            <p className="text-body-s text-ink-muted">{P.onceHint}</p>
          </div>
        </section>
      )}
      <p className="text-body-s text-ink-muted">{P.staysFree}</p>
      {extra}
    </div>
  );
}
