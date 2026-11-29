"use client";

import type { DeckCard } from "@/lib/discover/deck";
import { Deck } from "./Deck";

/** The deck plus what opens from it (the full profile, the match moment: Tasks 7 and 8). */
export function DiscoverDeck({ initial }: { initial: DeckCard[] }) {
  return <Deck initial={initial} />;
}
