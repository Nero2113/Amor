"use client";

import { useSyncExternalStore } from "react";

/**
 * One-time notices ("Got it", "OK"): remembered on this device the moment they're dismissed, so
 * the same notice never shows again on the next tab or page, even before the server catches up.
 * Every notice gets an id that includes its version (e.g. `policy:2026-12-28`), so a NEW update
 * still shows. Use `useSeen` for any notice added in future.
 */
const KEY = "amor-seen";
const EVENT = "amor-seen";

function all(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function readSeen(id: string): boolean {
  return all().includes(id);
}

export function markSeen(id: string) {
  try {
    const list = all();
    if (!list.includes(id)) localStorage.setItem(KEY, JSON.stringify([...list, id].slice(-100)));
  } catch {
    // private mode: it lasts until the page closes (the server still records it)
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** [seen, markSeen] for one notice id. Before hydration it reports "not seen" (the server decides). */
export function useSeen(id: string): [boolean, () => void] {
  const seen = useSyncExternalStore(
    subscribe,
    () => readSeen(id),
    () => false,
  );
  return [seen, () => markSeen(id)];
}
