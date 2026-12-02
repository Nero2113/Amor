"use client";

import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { VerificationBadge } from "@/components/profile/VerificationBadge";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { DeckCard as Card } from "@/lib/discover/deck";
import { swipeDecision } from "@/lib/discover/swipe";

const D = app.discover.deck;
const fill = (s: string, name: string) => s.replace("{name}", name);

/**
 * Design: Discover deck card (scrapbook). A taped polaroid: the main photo with the member's
 * crop, name and age, area and trip time, the verification mark, and their first prompt on a
 * sticky note. Someone who liked you with a note has it pinned on top.
 * The top card can be dragged: right = like, left = pass; it springs back otherwise.
 */
export function DeckCard({
  card,
  depth,
  leaving,
  onDecide,
  onOpen,
}: {
  card: Card;
  /** 0 = the top card; 1, 2 = the ones peeking out behind it. */
  depth: number;
  /** Set while this card flies off after a decision. */
  leaving?: "like" | "pass";
  onDecide?: (dir: "like" | "pass") => void;
  /** Tap (not drag) on the top card. */
  onOpen?: () => void;
}) {
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; t: number; lastX: number; lastT: number; id: number } | null>(
    null,
  );
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [dragging, setDragging] = useState(false);
  const top = depth === 0;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || 320);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const strength = Math.min(1, Math.abs(dx) / (0.3 * width));

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!top || leaving || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    drag.current = {
      x: e.clientX,
      t: e.timeStamp,
      lastX: e.clientX,
      lastT: e.timeStamp,
      id: e.pointerId,
    };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    setDx(e.clientX - d.x);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    const moved = e.clientX - d.x;
    const vx = moved / Math.max(1, e.timeStamp - d.t);
    if (Math.abs(moved) < 6 && e.timeStamp - d.t < 400) {
      setDx(0);
      onOpen?.();
      return;
    }
    const dir = swipeDecision({ dx: moved, vx, width });
    // Always let go of the drag: a decision flies the card off (`leaving`); one that can't go
    // through (daily limit, still saving, an error) springs it back instead of leaving it halfway.
    setDx(0);
    if (dir !== "back") onDecide?.(dir);
  };

  const flying = leaving === "like" ? 1 : leaving === "pass" ? -1 : 0;
  const x = flying ? flying * 1.5 * width : dx;
  return (
    <div
      ref={box}
      data-testid="deck-card"
      data-top={top || undefined}
      data-leaving={leaving}
      aria-hidden={!top}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
        setDx(0);
      }}
      className={cn(
        "mx-auto w-full touch-pan-y select-none",
        // The top card sets the pile's height; the ones behind sit under it.
        top
          ? "relative z-20 cursor-grab active:cursor-grabbing"
          : "pointer-events-none absolute inset-x-0 top-0",
        !dragging &&
          "transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-opacity",
        leaving && "opacity-0 motion-safe:opacity-100",
      )}
      style={{
        transform: top
          ? `translateX(${x}px) rotate(${x / 18}deg)`
          : `translateY(${depth * 10}px) rotate(${depth % 2 ? 3 : -3}deg) scale(${1 - depth * 0.04})`,
        zIndex: 20 - depth,
      }}
    >
      <article
        aria-label={`${card.name}, ${card.age}`}
        className="relative rounded-[4px] bg-surface p-3 pb-4 shadow-[0_6px_18px_rgba(46,10,20,0.2)]"
      >
        <span
          aria-hidden="true"
          className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-3 bg-highlight/80"
        />
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]">
          {card.photo && (
            <CroppedPhoto
              src={card.photo.url}
              alt={`${card.name}, main photo`}
              width={card.photo.width}
              height={card.photo.height}
              crop={card.photo.crop}
            />
          )}
          {/* Stamps fade in as the card is dragged. */}
          <span
            aria-hidden="true"
            className="absolute top-6 left-4 -rotate-12 rounded-[4px] border-4 border-[#2FA36B] px-3 py-1 text-heading-m font-extrabold tracking-widest text-[#2FA36B]"
            style={{ opacity: dx > 0 || leaving === "like" ? (leaving ? 1 : strength) : 0 }}
          >
            {D.stampLike}
          </span>
          <span
            aria-hidden="true"
            className="absolute top-6 right-4 rotate-12 rounded-[4px] border-4 border-accent px-3 py-1 text-heading-m font-extrabold tracking-widest text-accent"
            style={{ opacity: dx < 0 || leaving === "pass" ? (leaving ? 1 : strength) : 0 }}
          >
            {D.stampPass}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 px-1 pt-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-heading-m text-ink">
              {card.name}, {card.age}
            </h2>
            <VerificationBadge verified={card.verified} />
          </div>
          <p className="text-body-s text-ink-muted" data-testid="deck-place">
            {card.place}
          </p>
          {(card.compat != null || card.yourType) && (
            <div className="flex flex-wrap gap-2">
              {card.compat != null && (
                <span className="-rotate-1 rounded-full bg-highlight px-2.5 py-0.5 text-label-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.15)]">
                  {D.compat.replace("{n}", String(card.compat))}
                </span>
              )}
              {card.yourType && (
                <span className="rotate-1 rounded-full border-2 border-dashed border-ink-brand px-2.5 py-0.5 text-label-s text-ink-brand">
                  {D.yourType}
                </span>
              )}
            </div>
          )}
          {card.prompt && (
            <div className="mt-1 -rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-2 shadow-[0_2px_6px_rgba(46,10,20,0.12)]">
              <p className="text-label-s text-ink-muted">{card.prompt.question}</p>
              <p className="text-label-m text-ink">{card.prompt.answer}</p>
            </div>
          )}
          {top && onOpen && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onOpen}
              className="mt-1 self-start rounded-full border-2 border-dashed border-line-strong px-3 py-1.5 text-label-m text-ink-brand transition-transform hover:-rotate-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {fill(D.seeProfile, card.name)}
            </button>
          )}
        </div>
        {card.superLike && !card.note && (
          <div className="absolute -top-4 -right-3 z-10 rotate-3 rounded-[3px] bg-highlight px-3 py-2 text-label-m text-ink shadow-[0_4px_10px_rgba(46,10,20,0.2)]">
            {D.superLiked}
          </div>
        )}
        {card.note && (
          <div
            data-testid="deck-note"
            className="absolute -top-4 -right-3 z-10 max-w-[70%] rotate-3 rounded-[3px] bg-[#FFD9CC] px-3 py-2 shadow-[0_4px_10px_rgba(46,10,20,0.2)]"
          >
            <p className="text-label-s text-ink-brand">
              {card.superLike ? D.superLiked : fill(D.likedYou, card.name)}
            </p>
            <p className="text-body-s text-ink">“{card.note}”</p>
            {card.noteFlags?.map((f) => (
              <p
                key={f}
                role="note"
                className="mt-1.5 border-t border-dashed border-ink/25 pt-1.5 text-label-s text-ink"
              >
                {f === "money" ? app.safety.moneyTip : app.safety.offAppTip}
              </p>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
