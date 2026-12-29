"use client";

import { useState, useSyncExternalStore } from "react";

const key = (matchId: string) => `amor-hide-suggestions:${matchId}`;
const noop = () => () => {};

/** "Hide suggestions" in an empty chat: remembered on this device, per chat (nothing is sent anywhere). */
export function useHiddenSuggestions(matchId: string): [boolean, () => void] {
  const saved = useSyncExternalStore(
    noop,
    () => {
      try {
        return localStorage.getItem(key(matchId)) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
  const [now, setNow] = useState(false);
  const hide = () => {
    setNow(true);
    try {
      localStorage.setItem(key(matchId), "1");
    } catch {
      // private mode: hidden until the page closes
    }
  };
  return [saved || now, hide];
}
