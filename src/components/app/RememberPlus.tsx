"use client";

import { useEffect } from "react";
import { PLUS_KEY } from "./plus-key";

/** The device remembers whether the member has Amor Plus, so the opening title can show the gold heart
 *  before anything loads. Signed-out pages pass `active={false}`, so a shared phone forgets it. */
export function RememberPlus({ active }: { active: boolean }) {
  useEffect(() => {
    try {
      if (active) localStorage.setItem(PLUS_KEY, "1");
      else localStorage.removeItem(PLUS_KEY);
    } catch {
      // private mode: nothing to remember
    }
  }, [active]);
  return null;
}
