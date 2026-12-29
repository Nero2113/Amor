import Link from "next/link";
import { TicketNote } from "@/components/events/EventPage";
import { Ticket } from "@/components/tickets/Ticket";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { MyEventTicket } from "@/lib/events/types";
import { naira, type Purchase } from "@/lib/mixers/types";

const P = app.settings.purchases;

/** Design: Settings → Purchases. Upcoming event tickets (with their QR), then each payment as a till receipt:
 *  ticket, Paystack's fee, total, reference. */
export function Purchases({
  purchases,
  tickets = [],
}: {
  purchases: Purchase[];
  /** Organiser-event tickets for events that haven't ended. */
  tickets?: MyEventTicket[];
}) {
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-5 self-center">
      <h1 className="text-heading-l text-ink lg:text-display-l">{P.title}</h1>
      {tickets.length > 0 && (
        <section aria-labelledby="event-tickets" className="flex flex-col gap-3">
          <h2 id="event-tickets" className="text-heading-m text-ink">
            {P.tickets}
          </h2>
          <ul className="flex flex-col gap-4">
            {tickets.map((t) => (
              <li key={t.id} className="flex flex-col gap-1">
                <Ticket
                  kind={t.typeName}
                  title={t.eventName}
                  startsAt={t.startsAt}
                  perks={t.perks ? [t.perks] : []}
                  qrToken={t.status === "paid" ? t.qrToken : null}
                  note={<TicketNote ticket={t} />}
                />
                <Link
                  href={`/events/${t.eventId}`}
                  className="inline-flex min-h-11 items-center self-start text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
                >
                  {P.openEvent}
                  <span className="sr-only">: {t.eventName}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tickets.length > 0 && purchases.length > 0 && (
        <h2 className="text-heading-m text-ink">{P.receipts}</h2>
      )}
      {purchases.length === 0 ? (
        <p className="text-body-m text-ink-muted">{P.none}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {purchases.map((p) => (
            <li
              key={p.reference}
              data-testid="purchase"
              className="flex flex-col gap-2 rounded-[2px] border-y-4 border-dotted border-line bg-surface px-5 py-4 font-mono text-body-s text-ink shadow-[0_3px_10px_rgba(46,10,20,0.1)]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 font-sans">
                <p className="text-label-l">
                  {p.mixerName} · {p.className}
                </p>
                <p className="text-label-s text-ink-muted">{P.status[p.status]}</p>
              </div>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                <dt>{P.price}</dt>
                <dd className="text-right">{naira(p.priceKobo)}</dd>
                <dt>{P.fee}</dt>
                <dd className="text-right">{naira(p.feeKobo)}</dd>
                <dt className="font-bold">{P.total}</dt>
                <dd className="text-right font-bold">{naira(p.amountKobo)}</dd>
                <dt>{P.reference}</dt>
                <dd className="text-right break-all">{p.reference}</dd>
              </dl>
              {p.paidAt && <p className="text-ink-muted">{lagosLabel(p.paidAt)}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
