"use client";

import { useMemo } from "react";
import { PlusPage } from "@/components/plus/PlusPage";
import { samplePlus, samplePlusActions } from "@/components/plus/sample";

export function SamplePlus({
  now,
  as,
  from = null,
  paid,
}: {
  now: string;
  as: "free" | "plus" | "card-no";
  from?: string | null;
  paid: string | null;
}) {
  const actions = useMemo(() => samplePlusActions(now, as), [now, as]);
  return (
    <PlusPage
      from={from}
      status={samplePlus(now, as)}
      offer={{ priceKobo: 2000000, amountKobo: 2040610 }}
      paidRef={paid}
      actions={actions}
    />
  );
}
