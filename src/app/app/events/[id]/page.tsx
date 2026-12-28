import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventPage, type EventPageEvent } from "@/components/events/EventPage";
import app from "@/content/app.json";
import {
  eventChangeRefundAction,
  eventTicketAction,
  releaseEventHold,
  startEventCheckout,
} from "@/lib/events/checkout";
import { loadMyEventTickets, loadTicketOptions, loadWhatsOn } from "@/lib/events/data";
import { paymentAction } from "@/lib/mixers/actions";
import { payForMeActions } from "@/lib/payments/pay-for-me-actions";
import { loadMyPayRequests } from "@/lib/payments/pay-for-me-data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.events.title };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Body({ id, paid }: { id: string; paid: string | null }) {
  await connection();
  if (!UUID.test(id)) notFound();
  const supabase = await createServerClient();
  const [cards, mine, requests, organiserSlug] = await Promise.all([
    loadWhatsOn(supabase, id).catch((e: Error) => {
      console.error(e.message);
      return [];
    }),
    // Before organiser tickets are in the database this is just [].
    loadMyEventTickets(supabase).catch(() => []),
    // null before Pay for me is in the database: no "Pay for me" button then.
    loadMyPayRequests(supabase).catch(() => null),
    // No link to the organiser's page before it's in the database (or for a removed organiser).
    Promise.resolve(supabase.rpc("event_organiser_slug", { p_event: id }))
      .then((r) => (r.data as string | null) ?? null)
      .catch(() => null),
    // The organiser's page-view count (once a day). Alongside the reads, and nothing if it fails.
    Promise.resolve(supabase.rpc("note_event_view", { p_event: id })).catch(() => null),
  ]);
  const card = cards[0];
  const ticket = mine.find((t) => t.eventId === id && t.status !== "held") ?? null;
  // An event that's over or cancelled is still shown to people holding a ticket for it.
  const event: EventPageEvent | null = card
    ? { ...card, link: card.onAmor ? null : card.link }
    : ticket && {
        id,
        name: ticket.eventName,
        category: "other",
        venue: ticket.venue,
        area: ticket.area,
        startsAt: ticket.startsAt,
        organiser: ticket.organisation ?? undefined,
        link: null,
      };
  if (!event) notFound();
  // null: the database doesn't sell organiser tickets yet (or couldn't say): price and link, as before.
  const options = card ? await loadTicketOptions(supabase, id).catch(() => null) : null;
  return (
    <EventPage
      event={event}
      organiserSlug={organiserSlug}
      options={options}
      ticket={ticket}
      paidRef={paid}
      now={new Date().toISOString()}
      actions={{
        checkout: startEventCheckout,
        release: releaseEventHold,
        ticket: eventTicketAction,
        payment: paymentAction,
        changeRefund: eventChangeRefundAction,
      }}
      payRequest={requests?.find((r) => r.kind === "event" && r.targetId === id) ?? null}
      payActions={requests ? payForMeActions : undefined}
    />
  );
}

async function Params({ params, searchParams }: PageProps<"/app/events/[id]">) {
  const { id } = await params;
  const { paid } = await searchParams;
  return <Body id={id} paid={typeof paid === "string" ? paid : null} />;
}

/** Design: an organiser's event, its tickets on Amor, and your QR ticket. */
export default function Page(props: PageProps<"/app/events/[id]">) {
  return (
    <Suspense>
      <Params {...props} />
    </Suspense>
  );
}
