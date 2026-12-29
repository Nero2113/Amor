"use client";

import app from "@/content/app.json";
import { useMemo, useRef } from "react";
import type { DeckCard } from "@/lib/discover/deck";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import type { MatchPhoto } from "@/lib/matches/data";
import { sampleTastes } from "@/lib/tastes/sample";
import type { DeckActions } from "./Deck";
import { DiscoverDeck } from "./DiscoverDeck";
import type { NewMatch } from "./NewMatches";

/** Full profiles for the preview's made-up people (scenery photos, never real people). */
const SAMPLE_PROFILES: Record<string, ScrapbookProfile> = {
  Chioma: {
    name: "Chioma",
    age: 27,
    bothAt: "Gallery Night",
    verified: true,
    photos: [{ src: "/samples/palm-tall.jpg" }, { src: "/samples/lagoon-wide.jpg" }],
    loves: sampleTastes("jollof", "owambe", "beach-days"),
    hates: sampleTastes("traffic", "lateness"),
    prompts: [
      {
        question: "My perfect Lagos Saturday looks like…",
        answer: "Beach in the morning, owambe at night.",
      },
      { question: "Jollof, fried rice or ofada?", answer: "Party jollof. No contest." },
      { question: "The way to my heart is…", answer: "Suya and a good playlist." },
    ],
  },
  Tolu: {
    name: "Tolu",
    age: 29,
    photos: [{ src: "/samples/lagoon-wide.jpg" }],
    loves: sampleTastes("football", "afrobeats", "cooking"),
    prompts: [
      { question: "Jollof, fried rice or ofada?", answer: "Ofada with ayamase. Fight me." },
    ],
  },
  Ngozi: { name: "Ngozi", age: 31, verified: true },
};

/** The deck for design previews: swiping and rewinding work on screen, nothing is saved and
 *  nobody real is liked or passed (no server calls at all). */
export function SampleDeck({
  cards,
  picks = [],
  me,
  waiting = [],
}: {
  cards: DeckCard[];
  picks?: DeckCard[];
  me?: MatchPhoto | null;
  waiting?: NewMatch[];
}) {
  const passed = useRef<DeckCard[]>([]);
  const superUsed = useRef(false);
  const rewinds = useRef(0);
  const actions = useMemo<DeckActions>(
    () => ({
      like: async () => ({}),
      // One a day, as in the app.
      superLike: async () => {
        if (superUsed.current) return { superLimit: true };
        superUsed.current = true;
        return {};
      },
      pass: async (id) => {
        const card = cards.find((c) => c.id === id);
        if (card) passed.current.push(card);
        return {};
      },
      rewind: async () => {
        // Like a free member: one rewind a day.
        if (rewinds.current >= 1) return { error: app.discover.deck.rewindLimit };
        rewinds.current++;
        const card = passed.current.pop();
        return card ? { card } : { error: "Nothing to rewind in the preview." };
      },
      more: async () => [],
      profile: async (id) => {
        const card = [...cards, ...picks].find((c) => c.id === id);
        if (!card) return null;
        return (
          SAMPLE_PROFILES[card.name] ?? {
            name: card.name,
            age: card.age,
            verified: card.verified,
            photos: card.photo ? [{ src: card.photo.url }] : [],
          }
        );
      },
    }),
    [cards, picks],
  );
  return (
    <DiscoverDeck
      initial={cards}
      picks={picks}
      me={me}
      actions={actions}
      waiting={waiting}
      onSeen={() => {}}
    />
  );
}
