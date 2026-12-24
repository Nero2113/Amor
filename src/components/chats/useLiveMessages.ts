"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/browser";
import type { ChatMessage } from "@/lib/chats/types";

/**
 * A chat, live. Supabase Realtime (which applies the same row security as reading) rings when a
 * message lands in this chat, is deleted for everyone, or a reaction or tick changes; we then
 * fetch what changed through the server, so links and safety tips come out the same way every
 * time. While the live connection is down we check every 5 seconds instead, and also when the
 * page comes back into view. "typing…" is sent over the same channel and never saved.
 */
export function useLiveMessages({
  matchId,
  enabled,
  after,
  fetchNewer,
  onNew,
  onDeleted,
  onExtras,
}: {
  matchId: string;
  enabled: boolean;
  /** The time of the newest message on screen. */
  after: () => string;
  fetchNewer: (matchId: string, after: string) => Promise<ChatMessage[]>;
  onNew: (messages: ChatMessage[]) => void;
  /** A message was deleted for everyone. */
  onDeleted?: (id: string) => void;
  /** Reactions or ticks changed: fetch them again. */
  onExtras?: () => void;
}) {
  const latest = useRef({ after, fetchNewer, onNew, onDeleted, onExtras });
  useEffect(() => {
    latest.current = { after, fetchNewer, onNew, onDeleted, onExtras };
  });
  const [typing, setTyping] = useState(false);
  const channelRef = useRef<ReturnType<ReturnType<typeof createBrowserClient>["channel"]> | null>(
    null,
  );
  const lastSent = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let live = false;
    let busy = false;
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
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
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const report = (status: string) => {
      document.querySelector<HTMLElement>("[data-live]")?.setAttribute("data-live", status);
    };
    const changes = (table: string, event: "INSERT" | "UPDATE" | "*") => ({
      event,
      schema: "public",
      table,
      filter: `match_id=eq.${matchId}`,
    });
    // The live connection must carry the member's login, or row security shows it nothing;
    // the session loads in the background, so hand it over before joining.
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (stopped) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (stopped) return;
      channel = supabase
        .channel(`chat:${matchId}`)
        .on("postgres_changes", changes("messages", "INSERT"), () => void pull())
        .on("postgres_changes", changes("messages", "UPDATE"), (p) => {
          const row = p.new as { id?: string; deleted_at?: string | null };
          if (row.id && row.deleted_at) latest.current.onDeleted?.(row.id);
        })
        .on("postgres_changes", changes("message_reactions", "*"), () =>
          latest.current.onExtras?.(),
        )
        .on("postgres_changes", changes("chat_reads", "*"), () => latest.current.onExtras?.())
        .on("broadcast", { event: "typing" }, () => {
          setTyping(true);
          clearTimeout(typingTimer);
          typingTimer = setTimeout(() => setTyping(false), 4000);
        })
        .subscribe((status) => {
          live = status === "SUBSCRIBED";
          report(status);
          if (live) {
            channelRef.current = channel;
            void pull(); // catch anything sent while connecting
          }
        });
    })();
    const tick = setInterval(() => {
      if (!live) {
        void pull();
        latest.current.onExtras?.();
      }
    }, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void pull();
        latest.current.onExtras?.();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(tick);
      clearTimeout(typingTimer);
      channelRef.current = null;
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [matchId, enabled]);

  /** Tell the other person you're typing (at most every 2 seconds). */
  const sendTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastSent.current < 2000) return;
    lastSent.current = now;
    void channelRef.current?.send({ type: "broadcast", event: "typing", payload: {} });
  }, []);

  /** Their message arrived: they've stopped typing. */
  const stoppedTyping = useCallback(() => setTyping(false), []);
  return { typing, sendTyping, stoppedTyping };
}
