"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Tick } from "@/lib/chats/thread";
import type { ChatMessage } from "@/lib/chats/types";

const C = app.chats;
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });

/** ✓ sent · ✓✓ delivered · blue ✓✓ read. */
function Ticks({ tick }: { tick: Tick }) {
  return (
    <span
      aria-label={C.ticks[tick]}
      role="img"
      className={cn(
        "ml-1 inline-block text-[0.7rem] font-bold tracking-[-0.2em]",
        tick === "read" ? "text-[#53BDEB]" : "text-white/70",
      )}
    >
      {tick === "sent" ? "✓" : "✓✓"}
    </span>
  );
}

export type Quote = { name: string; text: string; id: string } | null;

/**
 * Design: a chat bubble, WhatsApp-style. Mine on the right in wine with ticks; theirs on the left
 * on paper. A reply shows the quoted message on top; photos and videos fill the bubble; reactions
 * sit under it; safety tips (only for the person receiving) below. Swipe right or use the options
 * button to reply, react or delete.
 */
export function MessageBubble({
  message,
  voice,
  quote,
  tick,
  reactions = [],
  onOptions,
  onSwipeReply,
  onOpenMedia,
  onQuote,
  menu,
  promptLabel,
}: {
  message: ChatMessage;
  voice?: ReactNode;
  quote?: Quote;
  tick?: Tick | null;
  reactions?: { emoji: string; count: number; mine: boolean }[];
  onOptions?: () => void;
  onSwipeReply?: () => void;
  onOpenMedia?: () => void;
  onQuote?: (id: string) => void;
  /** The options menu, when open (under the bubble). */
  menu?: ReactNode;
  /** "Tolu's prompt" / "Your prompt", for a reply to a prompt. */
  promptLabel?: string;
}) {
  const { mine } = message;
  const swipe = useRef<{ x: number; id: number } | null>(null);
  const deleted = !!message.deleted;
  const media = !deleted && (message.kind === "photo" || message.kind === "video");
  const aspect = message.width && message.height ? message.width / message.height : 4 / 5;
  return (
    <li
      id={`m-${message.id}`}
      className={cn(
        "group flex max-w-[85%] flex-col gap-1 scroll-mt-24",
        mine ? "self-end items-end" : "self-start items-start",
      )}
    >
      <div className={cn("flex items-start gap-1", mine && "flex-row-reverse")}>
        <div
          onPointerDown={(e) => (swipe.current = { x: e.clientX, id: e.pointerId })}
          onPointerUp={(e) => {
            if (swipe.current && e.clientX - swipe.current.x > 60) onSwipeReply?.();
            swipe.current = null;
          }}
          onContextMenu={(e) => {
            if (!onOptions) return;
            e.preventDefault();
            onOptions();
          }}
          className={cn(
            "relative overflow-hidden rounded-[14px] text-body-m break-words whitespace-pre-wrap shadow-[0_2px_6px_rgba(46,10,20,0.1)]",
            media ? "p-1" : "px-3 py-2",
            mine
              ? "rounded-br-[4px] bg-[#6B1D2F] text-white"
              : "rounded-bl-[4px] bg-surface text-ink",
          )}
        >
          {message.promptQuote && !deleted && (
            <div
              data-testid="prompt-quote"
              className={cn(
                "mb-1.5 -rotate-[0.5deg] rounded-[6px] px-2.5 py-1.5 text-body-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.15)]",
                mine ? "bg-[#FFE7B8]" : "bg-[#FFD9CC]",
              )}
            >
              <span className="block text-label-s text-ink-brand">💬 {promptLabel}</span>
              <span className="block text-label-s text-ink-muted">
                {message.promptQuote.question}
              </span>
              <span className="line-clamp-3">{message.promptQuote.answer}</span>
            </div>
          )}
          {quote && !deleted && (
            <button
              type="button"
              data-testid="quote"
              onClick={() => onQuote?.(quote.id)}
              className={cn(
                "mb-1.5 block w-full rounded-[8px] border-l-4 px-2 py-1 text-left text-body-s",
                mine ? "border-[#FFB547] bg-white/15" : "border-brand bg-app",
                media && "mx-1 mt-1 w-[calc(100%-0.5rem)]",
              )}
            >
              <span
                className={cn("block text-label-s", mine ? "text-[#FFD9A0]" : "text-ink-brand")}
              >
                {quote.name}
              </span>
              <span className="line-clamp-2">{quote.text}</span>
            </button>
          )}
          {deleted ? (
            <span className={cn("italic", mine ? "text-white/80" : "text-ink-muted")}>
              <span aria-hidden="true">🚫 </span>
              {C.messageDeleted}
            </span>
          ) : message.kind === "voice" ? (
            voice
          ) : media ? (
            <div className="flex flex-col">
              {message.kind === "photo" ? (
                <button
                  type="button"
                  onClick={onOpenMedia}
                  className="block overflow-hidden rounded-[11px]"
                  style={{
                    aspectRatio: Math.min(Math.max(aspect, 0.6), 1.6),
                    width: "min(16rem, 60vw)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived link */}
                  <img
                    src={message.mediaUrl}
                    alt={message.body ? `${C.photo}: ${message.body}` : C.photo}
                    className="size-full object-cover"
                  />
                </button>
              ) : (
                // eslint-disable-next-line jsx-a11y/media-has-caption -- a clip a member recorded; no captions exist
                <video
                  src={message.mediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={message.body ? `${C.video}: ${message.body}` : C.video}
                  className="rounded-[11px] bg-black object-cover"
                  style={{
                    aspectRatio: Math.min(Math.max(aspect, 0.6), 1.6),
                    width: "min(16rem, 60vw)",
                  }}
                />
              )}
              {message.body && <span className="px-2 pt-1.5">{message.body}</span>}
            </div>
          ) : (
            message.body
          )}
          <span
            className={cn(
              "ml-2 inline-flex items-center align-bottom text-label-s",
              media && "float-right px-2 pb-1",
              mine ? "text-white/70" : "text-ink-muted",
            )}
          >
            <span className="sr-only">{mine ? "Sent" : "Received"} </span>
            {clock(message.at)}
            {tick && <Ticks tick={tick} />}
          </span>
        </div>
        {onOptions && !deleted && (
          <button
            type="button"
            aria-label={C.options}
            onClick={onOptions}
            className="grid size-8 shrink-0 place-items-center self-center rounded-full text-ink-muted opacity-60 transition-opacity group-hover:opacity-100 hover:bg-ink/5 focus-visible:opacity-100 focus-visible:outline-3 focus-visible:outline-focus"
          >
            <span aria-hidden="true">⋯</span>
          </button>
        )}
      </div>
      {reactions.length > 0 && (
        <p
          data-testid="reactions"
          className={cn(
            "-mt-2.5 flex gap-1 rounded-full bg-surface px-1.5 py-0.5 text-label-s shadow-[0_1px_4px_rgba(46,10,20,0.15)]",
            mine ? "mr-2" : "ml-2",
          )}
        >
          {reactions.map((r) => (
            <span key={r.emoji} className={cn(r.mine && "font-bold")}>
              {r.emoji}
              {r.count > 1 && <span className="text-ink-muted"> {r.count}</span>}
            </span>
          ))}
        </p>
      )}
      {menu}
      {message.flags.map((f) => (
        <p
          key={f}
          role="note"
          className="max-w-full -rotate-[0.5deg] rounded-[3px] bg-[#FFE7B8] px-3 py-1.5 text-label-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.12)]"
        >
          {f === "money" ? app.safety.moneyTip : app.safety.offAppTip}
        </p>
      ))}
    </li>
  );
}

/** A date step in the conversation (an older one; the current plan shows the full card). */
export function DateNote({ message }: { message: ChatMessage }) {
  return (
    <li className="self-center">
      <p className="-rotate-[0.5deg] rounded-[3px] bg-[#FFE7B8] px-3 py-1.5 text-center text-label-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.12)]">
        {message.body}
        <span className="ml-2 text-ink-muted">{clock(message.at)}</span>
      </p>
    </li>
  );
}
