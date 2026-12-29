import type { Metadata } from "next";
import { myCity } from "@/lib/cities/data";
import { CityGate } from "@/components/cities/CityGate";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { WhatsOn } from "@/components/events/WhatsOn";
import app from "@/content/app.json";
import { checkInAction } from "@/lib/events/actions";
import { loadWhatsOn } from "@/lib/events/data";
import { loadMixersOn } from "@/lib/mixers/data";
import type { MixerSummary } from "@/lib/mixers/types";
import type { EventCard } from "@/lib/events/types";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.events.title };

async function Body() {
  await connection();
  let events: EventCard[] = [];
  let mixers: MixerSummary[] = [];
  try {
    const supabase = await createServerClient();
    [events, mixers] = await Promise.all([loadWhatsOn(supabase), loadMixersOn(supabase)]);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  const supabase = await createServerClient();
  return (
    <WhatsOn
      events={events}
      mixers={mixers}
      city={(await myCity(supabase)).name}
      actions={{ checkIn: checkInAction }}
      now={new Date().toISOString()}
    />
  );
}

/** Design: What's on (Lagos events from approved organisers). */
export default function EventsPage() {
  return (
    <Suspense>
      <CityGate>
        <Body />
      </CityGate>
    </Suspense>
  );
}
