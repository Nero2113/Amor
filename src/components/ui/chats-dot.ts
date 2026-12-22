"use client";

import { useSyncExternalStore } from "react";

/** "Something new in Chats" (a match you haven't opened yet): a dot on the Chats tab.
 *  Set from the server's count, or by Discover's new-matches strip; cleared by opening Chats. */
let on = false;
const listeners = new Set<() => void>();

export function setChatsDot(value: boolean) {
  if (on === value) return;
  on = value;
  listeners.forEach((l) => l());
}

export function useChatsDot(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => on,
    () => false,
  );
}
