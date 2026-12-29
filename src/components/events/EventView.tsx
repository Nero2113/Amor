import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import {
  agesLabel,
  capacityLabel,
  categoryLabel,
  CATEGORY_TONE,
  priceLabel,
  type Category,
} from "@/lib/events/format";
import { currentPrice } from "@/lib/events/tickets";

export type EventLook = {
  name: string;
  category: string;
  venue: string;
  area: string;
  startsAt: string;
  organiser?: string;
  description?: string | null;
  priceNaira?: number | null;
  dressCode?: string | null;
  ageMin?: number | null;
  ageMax?: number | null;
  capacity?: number | null;
  /** Ticket types sold on Amor. */
  tickets?: {
    name: string;
    price_kobo: number;
    early_price_kobo: number | null;
    early_until: string | null;
    perks: string | null;
  }[];
  /** Only once staff have approved it (or the organiser's own preview). */
  posterUrl?: string | null;
  trailerUrl?: string | null;
};

/** The poster area: the approved poster, or a plain card in the category's colours. */
export function EventPoster({ e, className }: { e: EventLook; className?: string }) {
  const tone =
    CATEGORY_TONE[(e.category as Category) in CATEGORY_TONE ? (e.category as Category) : "other"];
  return e.posterUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link from private storage
    <img
      src={e.posterUrl}
      alt={app.studio.form.poster}
      className={cn("aspect-[4/5] w-full rounded-[4px] bg-app object-cover", className)}
    />
  ) : (
    <div
      aria-hidden="true"
      className={cn(
        "flex aspect-[4/5] w-full flex-col justify-end rounded-[4px] bg-gradient-to-br p-4 text-white",
        tone,
        className,
      )}
    >
      <span className="text-label-s uppercase tracking-wide opacity-90">
        {categoryLabel(e.category)}
      </span>
      <span className="text-heading-m leading-tight">{e.name}</span>
    </div>
  );
}

/** Price, ages, places and dress code as small tags. */
export function EventFacts({ e }: { e: EventLook }) {
  const facts = [
    categoryLabel(e.category),
    priceLabel(e.priceNaira),
    agesLabel(e.ageMin, e.ageMax),
    capacityLabel(e.capacity),
    e.dressCode ? app.studio.show.dress.replace("{dress}", e.dressCode) : null,
  ].filter(Boolean) as string[];
  return (
    <ul className="flex flex-wrap gap-1.5">
      {facts.map((f) => (
        <li
          key={f}
          className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-label-s text-ink"
        >
          {f}
        </li>
      ))}
    </ul>
  );
}

function EventTickets({ tickets }: { tickets: NonNullable<EventLook["tickets"]> }) {
  const now = new Date().toISOString();
  return (
    <ul aria-label={app.studio.tickets.view} className="flex flex-col gap-2">
      {tickets.map((t, i) => {
        const price = currentPrice(
          {
            priceKobo: t.price_kobo,
            earlyPriceKobo: t.early_price_kobo,
            earlyUntil: t.early_until,
          },
          now,
        );
        return (
          <li key={i} className="rounded-[4px] border border-line bg-surface px-3 py-2">
            <p className="flex justify-between gap-3 text-label-l text-ink">
              <span className="min-w-0 break-words">{t.name}</span>
              <span>{priceLabel(price / 100)}</span>
            </p>
            {price !== t.price_kobo && (
              <p className="text-body-s text-ink-muted">
                {app.studio.tickets.earlyNow.replace("{when}", lagosLabel(t.early_until!))} ·{" "}
                {app.studio.tickets.regular.replace(
                  "{amount}",
                  (t.price_kobo / 100).toLocaleString("en-NG"),
                )}
              </p>
            )}
            {t.perks && <p className="text-body-s text-ink">{t.perks}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/** The whole event as members see it (also the organiser's preview before publishing). */
export function EventView({ e }: { e: EventLook }) {
  return (
    <article className="flex flex-col gap-3">
      <EventPoster e={e} className="max-w-[20rem] self-center" />
      <div className="flex flex-col gap-1">
        <h3 className="text-heading-m text-ink">{e.name}</h3>
        <p className="text-body-s text-ink-muted">
          {[e.venue, e.area, lagosLabel(e.startsAt)].filter(Boolean).join(" · ")}
          {e.organiser ? ` · ${e.organiser}` : ""}
        </p>
      </div>
      <EventFacts e={e} />
      {!!e.tickets?.length && <EventTickets tickets={e.tickets} />}
      {e.description && <p className="text-body-m whitespace-pre-line text-ink">{e.description}</p>}
      {e.trailerUrl && (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- an organiser's trailer; no captions exist
        <video
          src={e.trailerUrl}
          controls
          playsInline
          preload="metadata"
          aria-label={app.studio.chips.trailer}
          className="w-full max-w-[24rem] self-center rounded-[4px] bg-black"
        />
      )}
    </article>
  );
}
