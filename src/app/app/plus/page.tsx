import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SuperPackCard } from "@/components/plus/SuperPackCard";
import { superLikesLeftAction, superPackCheckoutAction } from "@/lib/superpack/actions";
import { loadSuperLikesLeft, loadSuperPackOffer } from "@/lib/superpack/data";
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

async function Body({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; from?: string; pack?: string }>;
}) {
  await connection();
  const { paid, from, pack } = await searchParams;
  const supabase = await createServerClient();
  const [status, offer, city, left, packOffer] = await Promise.all([
    loadPlus(supabase),
    loadOffer(supabase),
    loadCityStatus(supabase).catch(() => null),
    loadSuperLikesLeft(supabase),
    loadSuperPackOffer(supabase),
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
      extra={
        <SuperPackCard
          initial={left}
          offer={packOffer}
          packRef={typeof pack === "string" && /^amor_[0-9a-f]{32}$/.test(pack) ? pack : null}
          actions={{
            checkout: superPackCheckoutAction,
            payment: plusPaymentAction,
            left: superLikesLeftAction,
          }}
        />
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
