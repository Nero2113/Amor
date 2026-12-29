import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Purchases } from "@/components/mixers/Purchases";
import app from "@/content/app.json";
import { loadMyEventTickets } from "@/lib/events/data";
import { loadPurchases } from "@/lib/mixers/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.settings.purchases.title };

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const [purchases, tickets] = await Promise.all([
    loadPurchases(supabase),
    // Before organiser tickets are in the database this is just [].
    loadMyEventTickets(supabase).catch(() => []),
  ]);
  const now = Date.parse(new Date().toISOString());
  return (
    <Purchases
      purchases={purchases}
      tickets={tickets.filter((t) => t.status !== "held" && Date.parse(t.endsAt) > now)}
    />
  );
}

/** Settings → Purchases: upcoming event tickets, and receipts for mixer and event tickets. */
export default function PurchasesPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
