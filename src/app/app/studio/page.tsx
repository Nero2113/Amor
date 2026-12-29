import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PayoutsCard } from "@/components/studio/PayoutsCard";
import { Studio } from "@/components/studio/Studio";
import { HelpingCard, TeamCard } from "@/components/studio/TeamCard";
import app from "@/content/app.json";
import { byCity, CITY_IDS } from "@/lib/cities/types";
import {
  eventStatsAction,
  savePromosAction,
  saveTicketTypesAction,
  ticketSetupAction,
  ticketStatusAction,
} from "@/lib/events/studio-actions";
import {
  applyAction,
  cancelEventAction,
  newCodeAction,
  organiserEventsAction,
  organiserStatusAction,
  saveEventAction,
  seenNoticeAction,
} from "@/lib/organise/actions";
import { myEventPayoutsAction, myPayoutsAction } from "@/lib/organisers/payouts";
import { myTeamAction, myTeamsAction } from "@/lib/organisers/team";
import {
  finishTrailerAction,
  myMediaAction,
  removeMediaAction,
  startTrailerAction,
  uploadPosterAction,
} from "@/lib/studio/media";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.studio.title, robots: { index: false } };

async function Body() {
  await connection();
  const status = await organiserStatusAction();
  const approved = status?.status === "approved";
  const [events, media] = approved
    ? await Promise.all([organiserEventsAction(), myMediaAction()])
    : [[], []];
  // Undefined until the database has payouts: the card stays hidden.
  const [payouts, held] = approved
    ? await Promise.all([myPayoutsAction(), myEventPayoutsAction()])
    : [undefined, undefined];
  // Both empty until the database has door teams: nothing shows.
  const [team, teams] = await Promise.all([approved ? myTeamAction() : undefined, myTeamsAction()]);
  const supabase = await createServerClient();
  const { data: areas } = await supabase
    .from("areas")
    .select("id, name, city_id")
    .in("city_id", [...CITY_IDS])
    .order("name");
  const cityAreas = ((areas ?? []) as { id: number; name: string; city_id: string }[])
    .map((a) => ({ id: a.id, name: a.name, cityId: a.city_id }))
    .sort(byCity);
  const now = new Date().toISOString();
  return (
    <Studio
      initialStatus={status}
      initialEvents={events}
      initialMedia={media}
      areas={cityAreas}
      now={now}
      payouts={payouts !== undefined && <PayoutsCard initial={payouts} />}
      money={held && { events: held, account: payouts ?? null }}
      team={team && <TeamCard initial={team} />}
      helping={<HelpingCard initial={teams} areas={cityAreas} now={now} />}
      onSeen={seenNoticeAction}
      stats={eventStatsAction}
      tickets={{
        status: ticketStatusAction,
        setup: ticketSetupAction,
        saveTypes: saveTicketTypesAction,
        savePromos: savePromosAction,
      }}
      actions={{
        apply: applyAction,
        save: saveEventAction,
        cancel: cancelEventAction,
        newCode: newCodeAction,
        events: organiserEventsAction,
        status: organiserStatusAction,
      }}
      media={{
        list: myMediaAction,
        uploadPoster: uploadPosterAction,
        startTrailer: startTrailerAction,
        finishTrailer: finishTrailerAction,
        remove: removeMediaAction,
      }}
    />
  );
}

export default function StudioPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
