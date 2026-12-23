"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { EMOJI_GROUPS, rememberEmoji } from "./emoji";

const E = app.chats.emoji;
const KEY = "amor-recent-emoji";

function loadRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
}

/** Emoji to add to a message: Recently used first (kept on this device), then groups. */
export function EmojiPanel({
  onPick,
  onClose,
}: {
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const [recent, setRecent] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadRecent(),
  );
  const [tab, setTab] = useState<string>(() => (recent.length ? "recent" : "smileys"));
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const tabs = [
    ...(recent.length ? [{ id: "recent", icon: "🕘", label: E.recent, emoji: recent }] : []),
    ...EMOJI_GROUPS.map((g) => ({
      id: g.id,
      icon: g.icon,
      label: E.groups[g.id],
      emoji: [...g.emoji] as string[],
    })),
  ];
  const current = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  return (
    <div
      role="dialog"
      aria-label={E.panel}
      className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface p-2 shadow-[0_6px_18px_rgba(46,10,20,0.15)]"
    >
      <div role="tablist" aria-label={E.panel} className="flex gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === current.id}
            aria-label={t.label}
            title={t.label}
            onClick={() => setTab(t.id)}
            className={cn(
              "grid min-h-11 min-w-11 place-items-center rounded-full text-heading-s focus-visible:outline-3 focus-visible:outline-focus",
              t.id === current.id ? "bg-[#FFE7B8]" : "hover:bg-app",
            )}
          >
            <span aria-hidden="true">{t.icon}</span>
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-label={current.label}
        className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] overflow-y-auto"
      >
        {current.emoji.map((e) => (
          <button
            key={e}
            type="button"
            aria-label={E.pick.replace("{emoji}", e)}
            onClick={() => {
              onPick(e);
              const next = rememberEmoji(recent, e);
              setRecent(next);
              try {
                localStorage.setItem(KEY, JSON.stringify(next));
              } catch {
                /* private mode: no recents, the panel still works */
              }
            }}
            className="grid min-h-11 min-w-11 place-items-center rounded-md text-heading-m hover:bg-app focus-visible:outline-3 focus-visible:outline-focus"
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
