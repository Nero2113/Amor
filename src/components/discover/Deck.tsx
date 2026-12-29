"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import app from "@/content/app.json";
import {
  likeAction,
  moreCardsAction,
  passAction,
  profileAction,
  rewindAction,
  superLikeAction,
  type SwipeResult,
} from "@/lib/discover/actions";
import type { DeckCard as Card } from "@/lib/discover/deck";
import { DeckCard } from "./DeckCard";
import { DeckEmpty } from "./DeckEmpty";
import { NoteSheet } from "./NoteSheet";
import { ProfileSheet } from "./ProfileSheet";
import { SwipeControls } from "./SwipeControls";
import { TopPicks } from "./TopPicks";

const D = app.discover.deck;
const REFILL_AT = 5;
type Decision = "like" | "pass" | "super";

/** What the deck saves through. The real app uses the server; design previews pass on-screen
 *  stand-ins so they never like, pass or rewind anyone real. */
export type DeckActions = {
  like: typeof likeAction;
  superLike: typeof superLikeAction;
  pass: typeof passAction;
  rewind: typeof rewindAction;
  more: typeof moreCardsAction;
  profile: typeof profileAction;
};
const SERVER: DeckActions = {
  like: likeAction,
  superLike: superLikeAction,
  pass: passAction,
  rewind: rewindAction,
  more: moreCardsAction,
  profile: profileAction,
};

/**
 * Design: Discover deck (scrapbook). The pile of polaroids: drag the top one (touch or mouse),
 * use the buttons, or ← / → (and ↑ for a Super Like) on a keyboard. While a decision is being saved the card is locked,
 * so a double tap or a fast fling counts once. When fewer than 5 cards are left, more load.
 */
export function Deck({
  initial,
  picks: initialPicks = [],
  onMatch,
  actions = SERVER,
}: {
  initial: Card[];
  /** Today's Top Picks, on a board above the deck. */
  picks?: Card[];
  actions?: DeckActions;
  /** It's a match (the moment is shown by the parent). */
  onMatch?: (matchId: string, card: Card) => void;
}) {
  const [cards, setCards] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<"like" | "pass">();
  const [limit, setLimit] = useState(false);
  const [superLimit, setSuperLimit] = useState(false);
  const [message, setMessage] = useState<string>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [noting, setNoting] = useState(false);
  const [noteError, setNoteError] = useState<string>();
  const loading = useRef(false);
  const exhausted = useRef(false);
  const [picks, setPicks] = useState(initialPicks);
  const [pickId, setPickId] = useState<string>();
  const top = cards[0];
  // Who the sheets and decisions are about: a Top Pick that was tapped, else the top card.
  const pick = picks.find((p) => p.id === pickId);
  const subject = pick ?? top;

  const decide = useCallback(
    async (dir: Decision, note?: string) => {
      if (!subject || busy) return;
      const used =
        dir === "like" ? limit && D.limit : dir === "super" && superLimit && D.superLimit;
      if (used) {
        setMessage(used);
        if (note) setNoteError(used);
        return;
      }
      setBusy(true);
      setMessage(undefined);
      setNoteError(undefined);
      // A Super Like can be refused (one a day), so the card only flies once it's saved.
      if (!note && dir !== "super" && !pick) setLeaving(dir);
      let r: SwipeResult;
      try {
        r =
          dir === "like"
            ? await actions.like(subject.id, note)
            : dir === "super"
              ? await actions.superLike(subject.id, note)
              : await actions.pass(subject.id);
      } catch {
        r = { error: "That didn't go through. Check your connection and try again." };
      }
      setLeaving(undefined);
      if (r.limit || r.superLimit) {
        const text = r.limit ? D.limit : D.superLimit;
        if (r.limit) setLimit(true);
        else setSuperLimit(true);
        setMessage(text);
        if (note) setNoteError(text);
      } else if (r.error) {
        setMessage(r.error);
        if (note) setNoteError(r.error);
      } else {
        // Saved (or they're no longer available): the card goes, and any sheet closes.
        setProfileOpen(false);
        setNoting(false);
        setCards((c) => c.filter((x) => x.id !== subject.id));
        setPicks((c) => c.filter((x) => x.id !== subject.id));
        setPickId(undefined);
        if (r.matched) onMatch?.(r.matched.matchId, subject);
      }
      setBusy(false);
    },
    [subject, pick, busy, limit, superLimit, onMatch, actions],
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

  // ← pass, → like, ↑ Super Like (not while typing or while a dialog is open).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return; // holding the key decides once, not for everyone after
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], dialog[open]")) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") void decide("like");
      if (e.key === "ArrowLeft") void decide("pass");
      if (e.key === "ArrowUp") {
        e.preventDefault(); // don't scroll the page
        void decide("super");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [decide]);

  return (
    <section aria-label={D.label} className="flex w-full flex-col items-center gap-6">
      <TopPicks
        picks={picks}
        onOpen={(id) => {
          setPickId(id);
          setProfileOpen(true);
        }}
      />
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
        onSuper={() => void decide("super")}
        onRewind={() => void rewind()}
      />
      <p role="status" className="min-h-6 max-w-[22rem] text-center text-body-s text-ink-brand">
        {message ?? ""}
      </p>
      {(message === D.limit || message === D.rewindLimit) && (
        <Link
          href={`/plus?from=${message === D.limit ? "likes" : "rewind"}`}
          className="-mt-2 inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
        >
          ✨ {D.seePlus}
        </Link>
      )}
      {message === D.superLimit && (
        <Link
          href="/plus?from=super#super-likes"
          className="-mt-2 inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
        >
          ⭐ {D.getMoreSuper}
        </Link>
      )}
      <p className="hidden text-body-s text-ink-muted pointer-fine:block">{D.keysHint}</p>
      <ProfileSheet
        card={profileOpen && !noting ? (subject ?? null) : null}
        busy={busy}
        onClose={() => {
          setProfileOpen(false);
          setPickId(undefined);
        }}
        onDecide={(dir) => void decide(dir)}
        onNote={() => setNoting(true)}
        load={actions.profile}
        onBlocked={() => {
          setProfileOpen(false);
          setPickId(undefined);
          if (subject) {
            setCards((c) => c.filter((x) => x.id !== subject.id));
            setPicks((c) => c.filter((x) => x.id !== subject.id));
          }
        }}
      />
      <NoteSheet
        key={subject?.id}
        card={noting ? (subject ?? null) : null}
        busy={busy}
        error={noteError}
        onClose={() => {
          setNoting(false);
          setNoteError(undefined);
        }}
        onSend={(note, asSuper) => void decide(asSuper ? "super" : "like", note)}
      />
    </section>
  );
}
