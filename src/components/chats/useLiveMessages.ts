"use client";

import { useEffect, useRef } from "react";
import { createBrowserClient } from "@/lib/supabase/browser";
import type { ChatMessage } from "@/lib/chats/types";

/**
 * New messages, live. Supabase Realtime (which applies the same row security as reading) rings
 * when a message lands in this chat; we then fetch what's new through the server, so voice
 * links and safety tips come out the same way every time. While the live connection is down,
 * we check every 5 seconds instead, and also when the page comes back into view.
 */
export function useLiveMessages({
  matchId,
  enabled,
  after,
  fetchNewer,
  onNew,
}: {
  matchId: string;
  enabled: boolean;
  /** The time of the newest message on screen. */
  after: () => string;
  fetchNewer: (matchId: string, after: string) => Promise<ChatMessage[]>;
  onNew: (messages: ChatMessage[]) => void;
}) {
  const latest = useRef({ after, fetchNewer, onNew });
  useEffect(() => {
    latest.current = { after, fetchNewer, onNew };
  });
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let live = false;
    let busy = false;
    const pull = async () => {
      if (busy || stopped) return;
      busy = true;
      try {
        const { after: a, fetchNewer: f, onNew: n } = latest.current;
        const more = await f(matchId, a());
        if (!stopped && more.length) n(more);
      } catch {
        // offline: try again on the next ring or tick
      } finally {
        busy = false;
      }
    };
    const supabase = createBrowserClient();
    const channel = supabase
      .channel(`chat:${matchId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
        () => void pull(),
      )
      .subscribe((status) => {
        live = status === "SUBSCRIBED";
        if (live) void pull(); // catch anything sent while connecting
      });
    const tick = setInterval(() => {
      if (!live) void pull();
    }, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [matchId, enabled]);
}
