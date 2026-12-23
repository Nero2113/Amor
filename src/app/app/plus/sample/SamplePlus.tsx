"use client";

import { useMemo } from "react";
import { PlusPage } from "@/components/plus/PlusPage";
import { samplePlus, samplePlusActions } from "@/components/plus/sample";
import { SuperPackCard } from "@/components/plus/SuperPackCard";

export function SamplePlus({
  now,
  as,
  from = null,
  paid,
  pack = null,
  extra = 0,
}: {
  now: string;
  as: "free" | "plus" | "card-no";
  from?: string | null;
  paid: string | null;
  pack?: string | null;
  extra?: number;
}) {
  const actions = useMemo(() => samplePlusActions(now, as), [now, as]);
  return (
    <PlusPage
      from={from}
      status={samplePlus(now, as)}
      offer={{ priceKobo: 2000000, amountKobo: 2040610 }}
      paidRef={paid}
      actions={actions}
      extra={
        <SuperPackCard
          initial={{ extraLeft: pack ? 0 : extra, weekEndsAt: null, plus: as !== "free" }}
          offer={{ priceKobo: 500000, feeKobo: 17767, amountKobo: 517767 }}
          packRef={pack}
          actions={{
            checkout: async () => ({ error: "Preview: no payments here." }),
            payment: async () => "paid",
            left: async () => ({ extraLeft: extra || 10, weekEndsAt: null, plus: as !== "free" }),
          }}
        />
      }
    />
  );
}
