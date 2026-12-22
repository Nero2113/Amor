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
import { loadCityStatus } from "@/lib/cities/data";
import { loadOffer, loadPlus } from "@/lib/plus/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.plus.title };

async function Body({ searchParams }: { searchParams: Promise<{ paid?: string; from?: string }> }) {
  await connection();
  const { paid, from } = await searchParams;
  const supabase = await createServerClient();
  const [status, offer, city] = await Promise.all([
    loadPlus(supabase),
    loadOffer(supabase),
    loadCityStatus(supabase).catch(() => null),
  ]);
  return (
    <PlusPage
      status={status}
      offer={offer}
      paidRef={typeof paid === "string" ? paid : null}
      from={typeof from === "string" ? from : null}
      closedCity={
        city && !city.open ? (city.cityId === "elsewhere" ? "your city" : city.cityName) : null
      }
      actions={{
        checkout: plusCheckoutAction,
        cancel: cancelPlusAction,
        status: plusStatusAction,
        payment: plusPaymentAction,
      }}
    />
  );
}

/** Design: Amor Plus (₦20,000 a month): your Plus, and the two ways to pay. */
export default function Page({ searchParams }: PageProps<"/app/plus">) {
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
