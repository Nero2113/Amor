import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CityGate } from "@/components/cities/CityGate";
import { DatesTab, type DateRow, type MatchRow } from "@/components/dates/DatesTab";
import { WhatsOn } from "@/components/events/WhatsOn";
import app from "@/content/app.json";
import { loadChats } from "@/lib/chats/data";
import { myCity } from "@/lib/cities/data";
import { loadDatePlan } from "@/lib/dates/data";
import { checkInAction } from "@/lib/events/actions";
import { loadWhatsOn } from "@/lib/events/data";
import { loadMixersOn } from "@/lib/mixers/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.datesTab.title };

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const [people, whatsOn, city] = await Promise.all([
    (async () => {
      const dates: DateRow[] = [];
      const matches: MatchRow[] = [];
      try {
        const chats = (await loadChats(supabase)).filter((c) => !c.person.deleted);
        const plans = await Promise.all(
          chats.map((c) => loadDatePlan(supabase, c.matchId).catch(() => null)),
        );
        chats.forEach((c, i) => {
          const plan = plans[i];
          if (plan) dates.push({ matchId: c.matchId, plan });
          else
            matches.push({
              matchId: c.matchId,
              name: c.person.name,
              photoUrl: c.person.photo?.url,
            });
        });
      } catch (e) {
        unstable_rethrow(e);
        console.error(e); // mixers and events still show
      }
      return { dates, matches };
    })(),
    Promise.all([loadWhatsOn(supabase), loadMixersOn(supabase)]).catch((e) => {
      unstable_rethrow(e);
      console.error(e);
      return [[], []] as const;
    }),
    myCity(supabase).catch(() => ({ name: "Lagos" })),
  ]);
  const [events, mixers] = whatsOn;
  return (
    <DatesTab
      dates={people.dates}
      matches={people.matches}
      mixers={
        <WhatsOn
          embedded
          events={[...events]}
          mixers={[...mixers]}
          city={city.name}
          actions={{ checkIn: checkInAction }}
          now={new Date().toISOString()}
        />
      }
    />
  );
}

/** The Dates tab: your dates, plan one with a match, and mixers & events in your city. */
export default function DatesPage() {
  return (
    <Suspense>
      <CityGate>
        <Body />
      </CityGate>
    </Suspense>
  );
}
