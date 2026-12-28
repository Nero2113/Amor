"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Qr } from "@/components/mixers/Qr";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";

const M = app.mixers;

/** The first 8 characters of the ticket's token, as "ABCD 1234" (the door functions match on them). */
const shortCode = (token: string) => `${token.slice(0, 4)} ${token.slice(4, 8)}`.toUpperCase();

/** A printed ticket: what it's for, then its personal QR stub (only once paid). Mixers and organiser events. */
export function Ticket({
  kind,
  title,
  startsAt,
  perks,
  qrToken,
  note,
  headingId,
}: {
  /** The ticket class or type ("VIP"). */
  kind: string;
  /** The mixer's or event's name. */
  title: string;
  startsAt: string;
  perks: string[];
  qrToken: string | null;
  /** A status line under the details (removed, refunded, cancelled). */
  note?: ReactNode;
  /** Gives the "Your ticket" heading an id (for a section's aria-labelledby). */
  headingId?: string;
}) {
  return (
    <article
      data-testid="ticket"
      className="flex flex-col overflow-hidden rounded-[6px] bg-surface shadow-[0_6px_18px_rgba(46,10,20,0.18)] sm:flex-row"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-5">
        <h2 id={headingId} className="text-label-s text-ink-muted uppercase">
          {M.ticketTitle}
        </h2>
        <p className="text-heading-m break-words text-ink">{kind}</p>
        <p className="text-body-s break-words text-ink-muted">
          {title} · {lagosLabel(startsAt)}
        </p>
        {perks.length > 0 && (
          <ul className="flex list-disc flex-col gap-0.5 pl-5 text-body-s text-ink">
            {perks.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {note}
      </div>
      {qrToken && (
        <div className="flex flex-col items-center gap-2 border-t-2 border-dashed border-line bg-[#FFE7B8] p-5 sm:border-t-0 sm:border-l-2">
          <Qr
            value={qrToken}
            label={M.showAtDoor}
            className="size-40 bg-white p-1 [&_svg]:size-full"
          />
          {/* For typing at the door when the camera can't read the QR. */}
          <p data-testid="ticket-code" className="font-mono text-heading-m tracking-wider text-ink">
            {shortCode(qrToken)}
          </p>
          <p className="max-w-40 text-center text-body-s text-ink">{M.showAtDoor}</p>
        </div>
      )}
    </article>
  );
}

/** After a date, time or venue change: the holder can ask for their money back until `until`. */
export function ChangeRefund({
  until,
  onRefund,
}: {
  until: string | null;
  /** Asks for the refund; resolves with an error message, if any. */
  onRefund: () => Promise<{ error?: string }>;
}) {
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div data-testid="changed" className="flex flex-col gap-2 rounded-[3px] bg-[#FFD9CC] p-4">
      <p className="text-label-l text-ink">{M.changed.title}</p>
      {asked ? (
        <p role="status" className="text-body-s text-ink">
          {M.changed.requested}
        </p>
      ) : (
        <>
          {until && (
            <p className="text-body-s text-ink">
              {M.changed.body.replace("{time}", lagosLabel(until))}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() =>
              void onRefund().then((r) => {
                if (r.error) setError(r.error);
                else setAsked(true);
              })
            }
          >
            {M.changed.refund}
          </Button>
        </>
      )}
      <FormError message={error} />
    </div>
  );
}
