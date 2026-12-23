"use client";

import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { naira } from "@/lib/mixers/types";
import type { SuperLikesLeft, SuperPackActions, SuperPackOffer } from "@/lib/superpack/types";

const S = app.superPack;

/** Extra Super Likes: 10 more this week for ₦5,000, for everyone. Shown on the Amor Plus page. */
export function SuperPackCard({
  initial,
  offer,
  packRef,
  actions,
}: {
  initial: SuperLikesLeft;
  offer: SuperPackOffer;
  /** Back from Paystack with this payment: wait for it to be confirmed. */
  packRef: string | null;
  actions: SuperPackActions;
}) {
  const [left, setLeft] = useState(initial);
  const [state, setState] = useState<"idle" | "opening" | "checking" | "ready" | "late">(
    packRef ? "checking" : "idle",
  );
  const [error, setError] = useState<string>();
  // The latest actions, without restarting the payment check when a new object is passed.
  const act = useRef(actions);
  useEffect(() => {
    act.current = actions;
  });

  useEffect(() => {
    if (!packRef) return;
    let tries = 0;
    let stop = false;
    const check = async () => {
      if (stop) return;
      const status = await act.current.payment(packRef);
      if (status === "paid") {
        setLeft(await act.current.left());
        return setState("ready");
      }
      if (++tries >= 10) return setState("late");
      setTimeout(() => void check(), 2000);
    };
    void check();
    return () => {
      stop = true;
    };
  }, [packRef]);

  return (
    <section
      id="super-likes"
      aria-label={S.title}
      className="relative flex scroll-mt-24 flex-col gap-3 rounded-[4px] bg-surface p-5 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <span aria-hidden="true" className="absolute -top-3 right-5 rotate-6 text-heading-l">
        ⭐
      </span>
      <h2 className="text-heading-m text-ink">{S.title}</h2>
      <p className="text-body-m text-ink">
        {S.lead.replace("{plus}", left.plus ? S.plusPart : "")}
      </p>
      <p className="text-label-m text-ink">
        {S.priceLine
          .replace("{price}", naira(offer.priceKobo))
          .replace("{fee}", naira(offer.feeKobo))
          .replace("{total}", naira(offer.amountKobo))}
      </p>
      <p className="text-body-s text-ink-muted">{S.until}</p>
      {state === "checking" && (
        <p role="status" className="text-label-m text-ink">
          {S.checking}
        </p>
      )}
      {state === "ready" && (
        <p
          role="status"
          className="w-fit -rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-label-m text-ink"
        >
          {S.ready}
        </p>
      )}
      {state === "late" && (
        <p role="status" className="text-body-s text-ink-muted">
          {S.notYet}
        </p>
      )}
      {left.extraLeft > 0 && (
        <p className="text-label-m text-ink-brand">
          {S.left.replace("{n}", String(left.extraLeft))}
        </p>
      )}
      <FormError message={error} />
      <Button
        type="button"
        variant="gold"
        className="self-start"
        disabled={state === "opening"}
        onClick={async () => {
          setError(undefined);
          setState("opening");
          const r = await actions.checkout();
          if (r.url) return void (window.location.href = r.url);
          setState("idle");
          setError(r.error ?? S.failed);
        }}
      >
        {state === "opening" ? S.opening : left.extraLeft > 0 ? S.buyAgain : S.buy}
      </Button>
    </section>
  );
}
