"use client";

import { useEffect } from "react";
import { setChatsDot } from "./chats-dot";

/** Hands the server's "new matches" answer to the Chats tab dot. */
export function ChatsDotSeed({ on }: { on: boolean }) {
  useEffect(() => {
    if (on) setChatsDot(true);
  }, [on]);
  return null;
}
