"use client";

import { useState } from "react";
import type { DeckCard } from "@/lib/discover/deck";
import { markMatchSeenAction } from "@/lib/matches/actions";
import type { MatchPhoto } from "@/lib/matches/data";
import { Deck, type DeckActions } from "./Deck";
import { MatchMoment } from "./MatchMoment";
import { NewMatches } from "./NewMatches";

type Moment = { matchId: string; person: { id: string; name: string; photo?: MatchPhoto | null } };

/** The deck, plus matches. "It's a match!" fills the screen only when you complete a match
 *  yourself, while swiping. Matches someone else completed while you were away get a quiet
 *  strip above the deck instead (and a dot on Chats); opening the chat counts as seeing them. */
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
  /** Matches you haven't seen yet (someone else completed them): the quiet strip. */
  waiting?: Moment[];
  /** Design previews: on-screen stand-ins for saving (see Deck). */
  actions?: DeckActions;
  onSeen?: (matchId: string) => unknown;
}) {
  const [queue, setQueue] = useState<Moment[]>([]);
  const current = queue[0] ?? null;
  return (
    <>
      <NewMatches initial={waiting} onSeen={onSeen} />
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
