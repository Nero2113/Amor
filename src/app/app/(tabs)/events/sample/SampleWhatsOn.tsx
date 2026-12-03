"use client";

import { useMemo } from "react";
import { WhatsOn } from "@/components/events/WhatsOn";
import type { EventCard, EventsActions } from "@/lib/events/types";
import { sampleCheckIn } from "@/components/events/sample";

/** Design preview: made-up Lagos events; the code K7MQ3P checks in. Nothing is saved. */
export function SampleWhatsOn({ now }: { now: string }) {
  const events = useMemo<EventCard[]>(() => {
    const t = (h: number) => new Date(Date.parse(now) + h * 3600000).toISOString();
    return [
      {
        id: "e1",
        name: "Afrobeats Night",
        venue: "Hard Rock Lagos",
        area: "Victoria Island",
        startsAt: t(-1),
        endsAt: t(3),
        link: "https://lagosvibes.example/afrobeats",
        description: "Dance all night with DJ Spinall's crew.",
        organiser: "Lagos Vibes",
        canCheckIn: true,
      },
      {
        id: "e2",
        name: "Gallery Night",
        venue: "Nike Art Gallery",
        area: "Lekki Phase 1",
        startsAt: t(48),
        endsAt: t(52),
        link: "https://artloverslagos.example",
        description: null,
        organiser: "Art Lovers Lagos",
        canCheckIn: false,
      },
      {
        id: "e3",
        name: "Sunday Jazz Brunch",
        venue: "Terra Kulture",
        area: "Victoria Island",
        startsAt: t(72),
        endsAt: t(76),
        link: "https://terrakulture.example",
        description: "Live jazz and small chops.",
        organiser: "Island Jazz Club",
        canCheckIn: false,
      },
    ];
  }, [now]);
  const actions = useMemo<EventsActions>(() => ({ checkIn: sampleCheckIn }), []);
  return <WhatsOn events={events} actions={actions} />;
}
