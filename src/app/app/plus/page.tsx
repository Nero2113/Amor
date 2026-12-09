import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlusPage } from "@/components/plus/PlusPage";
import app from "@/content/app.json";
import {
  cancelPlusAction,
  plusCheckoutAction,
  plusPaymentAction,
  plusStatusAction,
} from "@/lib/plus/actions";
import { loadOffer, loadPlus } from "@/lib/plus/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.plus.title };

async function Body({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  await connection();
  const { paid } = await searchParams;
  const supabase = await createServerClient();
  const [status, offer] = await Promise.all([loadPlus(supabase), loadOffer(supabase)]);
  return (
    <PlusPage
      status={status}
      offer={offer}
      paidRef={typeof paid === "string" ? paid : null}
      actions={{
        checkout: plusCheckoutAction,
        cancel: cancelPlusAction,
        status: plusStatusAction,
        payment: plusPaymentAction,
      }}
    />
  );
}

/** Design: Amor Plus (₦6,000 a month): your Plus, and the two ways to pay. */
export default function Page({ searchParams }: PageProps<"/app/plus">) {
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
