"use client";

import Link from "next/link";
import { TicketScanner } from "@/components/moderation/TicketScanner";
import app from "@/content/app.json";
import { scanEventTicketAction } from "@/lib/events/door";

const D = app.studio.door;

/** The door for an organiser's event: scan or type each guest's ticket. */
export function EventDoor({ eventId, name }: { eventId: string; name: string }) {
  return (
    <TicketScanner
      title={D.title.replace("{event}", name)}
      labels={D}
      scan={(token) => scanEventTicketAction(eventId, token)}
      failed={D.failed}
    >
      <p className="text-body-s text-ink-muted">{D.lead}</p>
      <Link href="/studio" className="w-fit py-2 text-label-m text-ink-brand underline">
        {D.back}
      </Link>
    </TicketScanner>
  );
}
