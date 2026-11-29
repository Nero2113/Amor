"use client";

import { useMemo, useRef } from "react";
import type { DeckCard } from "@/lib/discover/deck";
import type { MatchPhoto } from "@/lib/matches/data";
import type { DeckActions } from "./Deck";
import { DiscoverDeck } from "./DiscoverDeck";

/** The deck for design previews: swiping and rewinding work on screen, nothing is saved and
 *  nobody real is liked or passed (no server calls at all). */
export function SampleDeck({ cards, me }: { cards: DeckCard[]; me?: MatchPhoto | null }) {
  const passed = useRef<DeckCard[]>([]);
  const actions = useMemo<DeckActions>(
    () => ({
      like: async () => ({}),
      pass: async (id) => {
        const card = cards.find((c) => c.id === id);
        if (card) passed.current.push(card);
        return {};
      },
      rewind: async () => {
        const card = passed.current.pop();
        return card ? { card } : { error: "Nothing to rewind in the preview." };
      },
      more: async () => [],
    }),
    [cards],
  );
  return <DiscoverDeck initial={cards} me={me} actions={actions} onSeen={() => {}} />;
}
