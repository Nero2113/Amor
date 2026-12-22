"use client";

import { useMemo } from "react";
import { WhatsOn } from "@/components/events/WhatsOn";
import type { EventCard, EventsActions } from "@/lib/events/types";
import { sampleCheckIn } from "@/components/events/sample";
import { sampleMixer } from "@/components/mixers/sample";

// A made-up poster (a gradient, never a real person).
const POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#6B1D2F"/><stop offset="1" stop-color="#FF6B4A"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/><text x="30" y="430" font-size="48" font-family="sans-serif" fill="#FFD66B">AFROBEATS</text><text x="30" y="475" font-size="28" font-family="sans-serif" fill="#fff">NIGHT · VI</text></svg>',
  );
const plain = {
  dressCode: null,
  ageMin: null,
  ageMax: null,
  capacity: null,
  posterUrl: null,
  trailerUrl: null,
};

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
        category: "party",
        priceNaira: 5000,
        dressCode: "All white",
        ageMin: 21,
        ageMax: 35,
        capacity: 200,
        posterUrl: POSTER,
        trailerUrl: "/samples/none.mp4",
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
        category: "other",
        priceNaira: 0,
        ...plain,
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
        category: "brunch",
        priceNaira: null,
        ...plain,
      },
    ];
  }, [now]);
  const actions = useMemo<EventsActions>(() => ({ checkIn: sampleCheckIn }), []);
  return (
    <WhatsOn events={events} mixers={[sampleMixer(now)]} actions={actions} embedded={embedded} />
  );
}
