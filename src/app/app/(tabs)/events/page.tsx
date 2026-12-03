import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { WhatsOn } from "@/components/events/WhatsOn";
import app from "@/content/app.json";
import { checkInAction } from "@/lib/events/actions";
import { loadWhatsOn } from "@/lib/events/data";
import type { EventCard } from "@/lib/events/types";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.events.title };

async function Body() {
  await connection();
  let events: EventCard[] = [];
  try {
    events = await loadWhatsOn(await createServerClient());
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  return <WhatsOn events={events} actions={{ checkIn: checkInAction }} />;
}

/** Design: What's on (Lagos events from approved organisers). */
export default function EventsPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
