"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { loadEmojiGroups, rememberEmoji, searchEmoji, type Emoji, type EmojiGroup } from "./emoji";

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

/** Every standard emoji (Unicode's list, in its groups), Recently used first, and a search by name. */
export function EmojiPanel({
  onPick,
  onClose,
}: {
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null);
  const [recent, setRecent] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadRecent(),
  );
  const [tab, setTab] = useState<string>(() => (recent.length ? "recent" : "smileys_emotion"));
  const [query, setQuery] = useState("");
  useEffect(() => {
    let live = true;
    void loadEmojiGroups().then((g) => live && setGroups(g));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const names = useMemo(
    () => new Map((groups ?? []).flatMap((g) => g.emoji.map((e) => [e.char, e.name]))),
    [groups],
  );
  const tabs = [
    ...(recent.length ? [{ id: "recent", icon: "🕘", label: E.recent }] : []),
    ...(groups ?? []).map((g) => ({
      id: g.id,
      icon: g.icon,
      label: E.groups[g.id as keyof typeof E.groups] ?? g.id,
    })),
  ];
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  const shown: Emoji[] = query.trim()
    ? searchEmoji(groups ?? [], query).slice(0, 120)
    : current?.id === "recent"
      ? recent.map((c) => ({ char: c, name: names.get(c) ?? c }))
      : (groups?.find((g) => g.id === current?.id)?.emoji ?? []);

  const pick = (e: string) => {
    onPick(e);
    const next = rememberEmoji(recent, e);
    setRecent(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* private mode: no recents, the panel still works */
    }
  };

  return (
    <div
      role="dialog"
      aria-label={E.panel}
      className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface p-2 shadow-[0_6px_18px_rgba(46,10,20,0.15)]"
    >
      <label className="sr-only" htmlFor="emoji-search">
        {E.search}
      </label>
      <input
        id="emoji-search"
        type="search"
        value={query}
        placeholder={E.search}
        onChange={(e) => setQuery(e.target.value)}
        className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m text-ink outline-none placeholder:text-ink-muted focus-visible:border-2 focus-visible:border-focus"
      />
      {!query.trim() && (
        <div role="tablist" aria-label={E.panel} className="flex gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === current?.id}
              aria-label={t.label}
              title={t.label}
              onClick={() => setTab(t.id)}
              className={cn(
                "grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full text-heading-s focus-visible:outline-3 focus-visible:outline-focus",
                t.id === current?.id ? "bg-[#FFE7B8]" : "hover:bg-app",
              )}
            >
              <span aria-hidden="true">{t.icon}</span>
            </button>
          ))}
        </div>
      )}
      <div
        role="tabpanel"
        aria-label={query.trim() ? E.search : (current?.label ?? E.panel)}
        className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] overflow-y-auto"
      >
        {!groups && <p className="col-span-full p-2 text-body-s text-ink-muted">{E.loading}</p>}
        {groups && query.trim() && shown.length === 0 && (
          <p className="col-span-full p-2 text-body-s text-ink-muted">{E.noMatch}</p>
        )}
        {shown.map((e) => (
          <button
            key={e.char}
            type="button"
            aria-label={e.name}
            title={e.name}
            onClick={() => pick(e.char)}
            className="grid min-h-11 min-w-11 place-items-center rounded-md text-heading-m hover:bg-app focus-visible:outline-3 focus-visible:outline-focus"
          >
            {e.char}
          </button>
        ))}
      </div>
    </div>
  );
}
