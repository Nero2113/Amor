import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Purchases } from "@/components/mixers/Purchases";
import app from "@/content/app.json";
import { loadPurchases } from "@/lib/mixers/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.settings.purchases.title };

async function Body() {
  await connection();
  return <Purchases purchases={await loadPurchases(await createServerClient())} />;
}

/** Settings → Purchases: receipts for mixer tickets. */
export default function PurchasesPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
