"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import app from "@/content/app.json";
import {
  likeAction,
  moreCardsAction,
  passAction,
  profileAction,
  rewindAction,
  type SwipeResult,
} from "@/lib/discover/actions";
import type { DeckCard as Card } from "@/lib/discover/deck";
import { DeckCard } from "./DeckCard";
import { DeckEmpty } from "./DeckEmpty";
import { NoteSheet } from "./NoteSheet";
import { ProfileSheet } from "./ProfileSheet";
import { SwipeControls } from "./SwipeControls";

const D = app.discover.deck;
const REFILL_AT = 5;

/** What the deck saves through. The real app uses the server; design previews pass on-screen
 *  stand-ins so they never like, pass or rewind anyone real. */
export type DeckActions = {
  like: typeof likeAction;
  pass: typeof passAction;
  rewind: typeof rewindAction;
  more: typeof moreCardsAction;
  profile: typeof profileAction;
};
const SERVER: DeckActions = {
  like: likeAction,
  pass: passAction,
  rewind: rewindAction,
  more: moreCardsAction,
  profile: profileAction,
};

/**
 * Design: Discover deck (scrapbook). The pile of polaroids: drag the top one (touch or mouse),
 * use the buttons, or ← / → on a keyboard. While a decision is being saved the card is locked,
 * so a double tap or a fast fling counts once. When fewer than 5 cards are left, more load.
 */
export function Deck({
  initial,
  onMatch,
  actions = SERVER,
}: {
  initial: Card[];
  actions?: DeckActions;
  /** It's a match (the moment is shown by the parent). */
  onMatch?: (matchId: string, card: Card) => void;
}) {
  const [cards, setCards] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<"like" | "pass">();
  const [limit, setLimit] = useState(false);
  const [message, setMessage] = useState<string>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [noting, setNoting] = useState(false);
  const [noteError, setNoteError] = useState<string>();
  const loading = useRef(false);
  const exhausted = useRef(false);
  const top = cards[0];

  const decide = useCallback(
    async (dir: "like" | "pass", note?: string) => {
      if (!top || busy) return;
      if (dir === "like" && limit) {
        setMessage(D.limit);
        if (note) setNoteError(D.limit);
        return;
      }
      setBusy(true);
      setMessage(undefined);
      setNoteError(undefined);
      if (!note) setLeaving(dir);
      let r: SwipeResult;
      try {
        r = dir === "like" ? await actions.like(top.id, note) : await actions.pass(top.id);
      } catch {
        r = { error: "That didn't go through. Check your connection and try again." };
      }
      setLeaving(undefined);
      if (r.limit) {
        setLimit(true);
        setMessage(D.limit);
        if (note) setNoteError(D.limit);
      } else if (r.error) {
        setMessage(r.error);
        if (note) setNoteError(r.error);
      } else {
        // Saved (or they're no longer available): the card goes, and any sheet closes.
        setProfileOpen(false);
        setNoting(false);
        setCards((c) => c.filter((x) => x.id !== top.id));
        if (r.matched) onMatch?.(r.matched.matchId, top);
      }
      setBusy(false);
    },
    [top, busy, limit, onMatch, actions],
  );

  async function rewind() {
    if (busy) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const r = await actions.rewind();
      if (r.card) setCards((c) => [r.card!, ...c.filter((x) => x.id !== r.card!.id)]);
      else setMessage(r.error);
    } catch {
      setMessage("That didn't go through. Check your connection and try again.");
    }
    setBusy(false);
  }

  // Keep the pile topped up.
  useEffect(() => {
    if (cards.length > REFILL_AT || loading.current || exhausted.current) return;
    loading.current = true;
    actions
      .more(cards.map((c) => c.id))
      .then((more) => {
        if (!more.length) exhausted.current = true;
        else setCards((c) => [...c, ...more.filter((m) => !c.some((x) => x.id === m.id))]);
      })
      .catch(() => {})
      .finally(() => (loading.current = false));
  }, [cards, actions]);

  // ← pass, → like (not while typing or while a dialog is open).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return; // holding the key decides once, not for everyone after
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], dialog[open]")) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") void decide("like");
      if (e.key === "ArrowLeft") void decide("pass");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [decide]);

  return (
    <section aria-label={D.label} className="flex w-full flex-col items-center gap-6">
      {top ? (
        // Sized from the screen height so the buttons stay above the tab bar on any phone.
        <div className="relative w-full max-w-[max(15rem,min(22rem,calc((100dvh-31rem)*0.8)))]">
          {cards
            .slice(0, 3)
            .map((c, i) => (
              <DeckCard
                key={c.id}
                card={c}
                depth={i}
                leaving={i === 0 ? leaving : undefined}
                onDecide={i === 0 ? (dir) => void decide(dir) : undefined}
                onOpen={i === 0 ? () => setProfileOpen(true) : undefined}
              />
            ))
            .reverse()}
        </div>
      ) : (
        <DeckEmpty />
      )}
      <SwipeControls
        name={top?.name}
        busy={busy}
        onPass={() => void decide("pass")}
        onLike={() => void decide("like")}
        onRewind={() => void rewind()}
      />
      <p role="status" className="min-h-6 max-w-[22rem] text-center text-body-s text-ink-brand">
        {message ?? ""}
      </p>
      <p className="hidden text-body-s text-ink-muted pointer-fine:block">{D.keysHint}</p>
      <ProfileSheet
        card={profileOpen && !noting ? (top ?? null) : null}
        busy={busy}
        onClose={() => setProfileOpen(false)}
        onDecide={(dir) => void decide(dir)}
        onNote={() => setNoting(true)}
        load={actions.profile}
        onBlocked={() => {
          setProfileOpen(false);
          if (top) setCards((c) => c.filter((x) => x.id !== top.id));
        }}
      />
      <NoteSheet
        key={top?.id}
        card={noting ? (top ?? null) : null}
        busy={busy}
        error={noteError}
        onClose={() => {
          setNoting(false);
          setNoteError(undefined);
        }}
        onSend={(note) => void decide("like", note)}
      />
    </section>
  );
}
