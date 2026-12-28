import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PayoutsCard } from "@/components/studio/PayoutsCard";
import { Studio } from "@/components/studio/Studio";
import app from "@/content/app.json";
import { byCity, CITY_IDS } from "@/lib/cities/types";
import {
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
import { myPayoutsAction } from "@/lib/organisers/payouts";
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
  const payouts = approved ? await myPayoutsAction() : undefined;
  const supabase = await createServerClient();
  const { data: areas } = await supabase
    .from("areas")
    .select("id, name, city_id")
    .in("city_id", [...CITY_IDS])
    .order("name");
  return (
    <Studio
      initialStatus={status}
      initialEvents={events}
      initialMedia={media}
      areas={((areas ?? []) as { id: number; name: string; city_id: string }[])
        .map((a) => ({ id: a.id, name: a.name, cityId: a.city_id }))
        .sort(byCity)}
      now={new Date().toISOString()}
      payouts={payouts !== undefined && <PayoutsCard initial={payouts} />}
      onSeen={seenNoticeAction}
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
