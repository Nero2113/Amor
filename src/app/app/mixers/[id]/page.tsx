import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MixerPage } from "@/components/mixers/MixerPage";
import { NO_PLUS, loadPlus } from "@/lib/plus/data";
import app from "@/content/app.json";
import {
  answerSitAction,
  askToSitAction,
  changeRefundAction,
  checkoutAction,
  guestsAction,
  joinWaitlistAction,
  leaveWaitlistAction,
  paymentAction,
  setShowToVipAction,
  sitRequestsAction,
  ticketAction,
} from "@/lib/mixers/actions";
import {
  loadClasses,
  loadGuests,
  loadMixer,
  loadMyTickets,
  loadSitRequests,
} from "@/lib/mixers/data";
import { payForMeActions } from "@/lib/payments/pay-for-me-actions";
import { loadMyPayRequests } from "@/lib/payments/pay-for-me-data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.mixers.title };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Body({ id, paid }: { id: string; paid: string | null }) {
  await connection();
  if (!UUID.test(id)) notFound();
  const supabase = await createServerClient();
  const tickets = await loadMyTickets(supabase);
  const ticket = tickets.find((t) => t.mixerId === id && t.status !== "held") ?? null;
  const mixer = await loadMixer(supabase, id);
  // A mixer that's over or cancelled is still shown to people holding a ticket for it.
  const shown =
    mixer ??
    (ticket && {
      id,
      name: ticket.mixerName,
      venue: ticket.venue,
      area: ticket.area,
      startsAt: ticket.startsAt,
      endsAt: ticket.endsAt,
      fromKobo: 0,
    });
  if (!shown) notFound();
  const paidTicket = ticket?.status === "paid";
  const [classes, guests, requests, generalSale, plus, payRequests] = await Promise.all([
    mixer ? loadClasses(supabase, id) : Promise.resolve([]),
    paidTicket && ticket.vipSee ? loadGuests(supabase, id) : Promise.resolve([]),
    paidTicket ? loadSitRequests(supabase, id) : Promise.resolve([]),
    mixer
      ? supabase
          .rpc("mixer_general_sale", { p_id: id })
          .then((r) => (r.data as string | null) ?? null)
      : Promise.resolve(null),
    loadPlus(supabase).catch(() => NO_PLUS),
    // null before Pay for me is in the database: no "Pay for me" button then.
    mixer ? loadMyPayRequests(supabase).catch(() => null) : Promise.resolve(null),
  ]);
  return (
    <MixerPage
      mixer={shown}
      classes={classes}
      ticket={ticket}
      paidRef={paid}
      guests={guests}
      requests={requests}
      now={new Date().toISOString()}
      early={generalSale ? { until: generalSale, plus: plus.active } : null}
      actions={{
        checkout: checkoutAction,
        joinWaitlist: joinWaitlistAction,
        leaveWaitlist: leaveWaitlistAction,
        ticket: ticketAction,
        setShowToVip: setShowToVipAction,
        guests: guestsAction,
        askToSit: askToSitAction,
        requests: sitRequestsAction,
        answerSit: answerSitAction,
        changeRefund: changeRefundAction,
        payment: paymentAction,
      }}
      payRequest={payRequests?.find((r) => r.kind === "mixer" && r.targetId === id) ?? null}
      payActions={payRequests ? payForMeActions : undefined}
    />
  );
}

async function Params({ params, searchParams }: PageProps<"/app/mixers/[id]">) {
  const { id } = await params;
  const { paid } = await searchParams;
  return <Body id={id} paid={typeof paid === "string" ? paid : null} />;
}

/** Design: an Amor Mixer: its ticket classes, then your ticket (and VIP guests). */
export default function Page(props: PageProps<"/app/mixers/[id]">) {
  return (
    <Suspense>
      <Params {...props} />
    </Suspense>
  );
}
