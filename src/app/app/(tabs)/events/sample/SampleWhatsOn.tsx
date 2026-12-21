"use client";

import { useMemo } from "react";
import { WhatsOn } from "@/components/events/WhatsOn";
import type { EventCard, EventsActions } from "@/lib/events/types";
import { sampleCheckIn } from "@/components/events/sample";
import { sampleMixer } from "@/components/mixers/sample";

/** Design preview: made-up Lagos events; the code K7MQ3P checks in. Nothing is saved. */
export function SampleWhatsOn({ now, embedded }: { now: string; embedded?: boolean }) {
  const events = useMemo<EventCard[]>(() => {
    // On the hour, like real events.
    const hour = Math.floor(Date.parse(now) / 3600000) * 3600000;
    const t = (h: number) => new Date(hour + h * 3600000).toISOString();
    return [
      {
        id: "e1",
        name: "Afrobeats Night",
        venue: "The Rooftop VI",
        area: "Victoria Island",
        startsAt: t(-1),
        endsAt: t(3),
        link: "https://lagosvibes.example/afrobeats",
        description: "Dance all night to the best of Afrobeats.",
        organiser: "Lagos Vibes",
        canCheckIn: true,
      },
      {
        id: "e2",
        name: "Gallery Night",
        venue: "Lekki Art House",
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
        venue: "Island Jazz Lounge",
        area: "Victoria Island",
        startsAt: t(72),
        endsAt: t(76),
        link: "https://islandjazz.example",
        description: "Live jazz and small chops.",
        organiser: "Island Jazz Club",
        canCheckIn: false,
      },
    ];
  }, [now]);
  const actions = useMemo<EventsActions>(() => ({ checkIn: sampleCheckIn }), []);
  return (
    <WhatsOn events={events} mixers={[sampleMixer(now)]} actions={actions} embedded={embedded} />
  );
}
