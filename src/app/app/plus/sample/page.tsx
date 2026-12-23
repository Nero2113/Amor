import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SamplePlus } from "./SamplePlus";

export const metadata: Metadata = { title: "Amor Plus preview", robots: { index: false } };

async function Body({
  searchParams,
}: {
  searchParams: Promise<{
    as?: string;
    card?: string;
    paid?: string;
    from?: string;
    pack?: string;
    extra?: string;
  }>;
}) {
  await connection();
  const q = await searchParams;
  const as = q.as === "plus" ? (q.card === "no" ? "card-no" : "plus") : "free";
  return (
    <SamplePlus
      now={new Date().toISOString()}
      as={as}
      paid={typeof q.paid === "string" ? q.paid : null}
      from={typeof q.from === "string" ? q.from : null}
      pack={typeof q.pack === "string" ? q.pack : null}
      extra={Number(q.extra) || 0}
    />
  );
}

/** Amor Plus with made-up states, for design reviews: free; `?as=plus` (renews by card); `&card=no` (a card
 *  Paystack can't renew); `?paid=x` (back from Paystack). Nothing is saved. Hidden in production unless SHOW_DESIGN=1. */
export default function PlusPreviewPage({ searchParams }: PageProps<"/app/plus/sample">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
