"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { BoostActions, PlusPerks } from "@/lib/plus/types";

const P = app.plus;

/** Design: a slim gold strip above the deck for Plus members: Super Likes left this week, and Boost. */
export function PlusBar({ perks, actions }: { perks: PlusPerks; actions: BoostActions }) {
  const [endsAt, setEndsAt] = useState(perks.boostEndsAt);
  const [left, setLeft] = useState(perks.boostLeft);
  const [now, setNow] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const minutes =
    endsAt && now !== null ? Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 60000)) : 0;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[4px] bg-[#FFE7B8] px-4 py-2 shadow-sm">
      <p className="text-label-m text-ink">
        <span aria-hidden="true">⭐ </span>
        {P.superLeft.replace("{n}", String(perks.superLikesLeft))}
      </p>
      {minutes > 0 ? (
        <p role="status" className="text-label-m text-ink-brand">
          <span aria-hidden="true">🚀 </span>
          {P.boost.running.replace("{min}", String(minutes))}
        </p>
      ) : (
        left && (
          <Button
            type="button"
            variant="gold"
            title={P.boost.hint}
            onClick={() =>
              void actions.boost().then((r) => {
                if (r.error) return setError(r.error);
                setEndsAt(r.endsAt ?? null);
                setLeft(false);
                setNow(Date.now());
              })
            }
          >
            {P.boost.button}
          </Button>
        )
      )}
      {error && <p className="text-body-s text-danger">{error}</p>}
    </div>
  );
}
