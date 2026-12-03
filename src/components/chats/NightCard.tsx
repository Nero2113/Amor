"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { themePrompt, type NightTheme } from "@/lib/dates/night";

const N = app.dates.night;
const G = app.chats.games;
const ICON: Record<NightTheme, string> = { throwback: "📼", foodie: "🍲", holiday: "🏝️" };

// "Not now" lasts for the night, on this device. Storage can be missing or blocked: then the card
// just comes back next time the chat opens.
const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Design: Friday date night's themed game (the quiet-chat index card with the theme's name and a
 *  strip of party tape). "Send it" puts the prompt in the message box; "Not now" hides it tonight. */
export function NightCard({
  matchId,
  day,
  theme,
  onPick,
}: {
  matchId: string;
  /** The Lagos day (YYYY-MM-DD): one prompt per chat for the night. */
  day: string;
  theme: NightTheme;
  onPick: (text: string) => void;
}) {
  const id = useId();
  const key = `amor-night:${day}:${matchId}`;
  const [hidden, setHidden] = useState(false);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
  const [offset, setOffset] = useState(0);
  if (hidden || dismissed) return null;
  const prompt = themePrompt(theme, matchId, day, offset);
  return (
    <section
      aria-labelledby={id}
      className="mx-1 mb-3 rotate-[0.4deg] rounded-[3px] border-t-4 border-[#E8A23A] bg-[#FFF8EC] px-4 py-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <h2 id={id} className="text-label-s text-ink-muted">
        <span aria-hidden="true">{ICON[theme]} </span>
        {N.cardTitle.replace("{theme}", N.themes[theme].name)}
      </h2>
      <p data-testid="game-prompt" aria-live="polite" className="mt-1 text-body-m text-ink">
        {prompt}
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem(key, "1");
            } catch {}
            listeners.forEach((fn) => fn());
          }}
        >
          {N.notNow}
        </Button>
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
