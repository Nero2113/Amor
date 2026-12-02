"use client";

import { useState } from "react";
import type { DeckCard } from "@/lib/discover/deck";
import { markMatchSeenAction } from "@/lib/matches/actions";
import type { MatchPhoto } from "@/lib/matches/data";
import { Deck, type DeckActions } from "./Deck";
import { MatchMoment } from "./MatchMoment";

type Moment = { matchId: string; person: { id: string; name: string; photo?: MatchPhoto | null } };

/** The deck, plus "It's a match": straight away when you complete a match, and once, the next
 *  time you open the app, for matches someone else completed while you were away. */
export function DiscoverDeck({
  initial,
  picks,
  me,
  waiting = [],
  actions,
  onSeen = markMatchSeenAction,
}: {
  initial: DeckCard[];
  /** Today's Top Picks. */
  picks?: DeckCard[];
  /** Your main photo, for the match moment. */
  me?: MatchPhoto | null;
  /** Matches you haven't seen the moment for yet. */
  waiting?: Moment[];
  /** Design previews: on-screen stand-ins for saving (see Deck). */
  actions?: DeckActions;
  onSeen?: (matchId: string) => unknown;
}) {
  const [queue, setQueue] = useState<Moment[]>(waiting);
  const current = queue[0] ?? null;
  return (
    <>
      <Deck
        initial={initial}
        picks={picks}
        actions={actions}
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
          if (current) void onSeen(current.matchId);
          setQueue((q) => q.slice(1));
        }}
      />
    </>
  );
}
