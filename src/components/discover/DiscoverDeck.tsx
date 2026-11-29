"use client";

import { useState } from "react";
import type { DeckCard } from "@/lib/discover/deck";
import { markMatchSeenAction } from "@/lib/matches/actions";
import type { MatchPhoto } from "@/lib/matches/data";
import { Deck } from "./Deck";
import { MatchMoment } from "./MatchMoment";

type Moment = { matchId: string; person: { id: string; name: string; photo?: MatchPhoto | null } };

/** The deck, plus "It's a match": straight away when you complete a match, and once, the next
 *  time you open the app, for matches someone else completed while you were away. */
export function DiscoverDeck({
  initial,
  me,
  waiting = [],
}: {
  initial: DeckCard[];
  /** Your main photo, for the match moment. */
  me?: MatchPhoto | null;
  /** Matches you haven't seen the moment for yet. */
  waiting?: Moment[];
}) {
  const [queue, setQueue] = useState<Moment[]>(waiting);
  const current = queue[0] ?? null;
  return (
    <>
      <Deck
        initial={initial}
        onMatch={(matchId, card) =>
          setQueue((q) => [
            ...q,
            { matchId, person: { id: card.id, name: card.name, photo: card.photo } },
          ])
        }
      />
      <MatchMoment
        match={current}
        me={me}
        onClose={() => {
          if (current) void markMatchSeenAction(current.matchId);
          setQueue((q) => q.slice(1));
        }}
      />
    </>
  );
}
