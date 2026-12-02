"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { gameFor } from "@/lib/chats/games";

const G = app.chats.games;

/** Design: a game card on a quiet chat (scrapbook index card). One prompt a day per chat;
 *  "Send it" puts it in the message box to edit or send, "Another one" shows the next. */
export function QuietCard({
  matchId,
  day,
  onPick,
}: {
  matchId: string;
  /** The Lagos day (YYYY-MM-DD), so the prompt stays the same all day. */
  day: string;
  onPick: (text: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const prompt = gameFor(matchId, day, offset);
  return (
    <section
      aria-labelledby="quiet-title"
      className="mx-1 mb-3 -rotate-[0.5deg] rounded-[3px] border-t-4 border-ink-brand/40 bg-[#FFF8EC] px-4 py-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <h2 id="quiet-title" className="text-label-s text-ink-muted">
        <span aria-hidden="true">🎲 </span>
        {G.title}
      </h2>
      <p data-testid="game-prompt" aria-live="polite" className="mt-1 text-body-m text-ink">
        {prompt}
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => setOffset((o) => o + 1)}>
          {G.another}
        </Button>
        <Button type="button" variant="gold" onClick={() => onPick(prompt)}>
          {G.send}
        </Button>
      </div>
    </section>
  );
}
