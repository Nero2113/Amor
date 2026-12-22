import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleMixer } from "./SampleMixer";

export const metadata: Metadata = { title: "Mixer preview", robots: { index: false } };

async function Body({
  searchParams,
}: {
  searchParams: Promise<{
    paid?: string;
    as?: string;
    changed?: string;
    early?: string;
    plus?: string;
  }>;
}) {
  await connection();
  const q = await searchParams;
  return (
    <SampleMixer
      now={new Date().toISOString()}
      paid={typeof q.paid === "string" ? q.paid : null}
      vip={q.as === "vip"}
      changed={q.changed === "1"}
      early={q.early === "1" ? { plus: q.plus === "1" } : null}
    />
  );
}

/** An Amor Mixer with made-up data, for design reviews. `?paid=x` is the return from Paystack;
 *  `?as=vip` shows a VIP ticket with who's coming; `&changed=1` a date change. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function MixerPreviewPage({ searchParams }: PageProps<"/app/mixers/sample">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
