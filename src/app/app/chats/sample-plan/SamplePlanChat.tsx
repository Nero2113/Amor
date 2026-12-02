"use client";

import { useMemo } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import { sampleDateActions } from "@/components/dates/sample";
import type { ChatActions } from "@/lib/chats/types";

/** Design preview: a chat with Chioma; planning a date works on screen, nothing is sent. */
export function SamplePlanChat({ now }: { now: string }) {
  const actions = useMemo<ChatActions>(
    () => ({
      sendText: async (_m, body) => ({
        message: {
          id: crypto.randomUUID(),
          mine: true,
          kind: "text",
          body,
          flags: [],
          at: new Date().toISOString(),
        },
      }),
      newerThan: async () => [],
    }),
    [],
  );
  const dates = useMemo(() => sampleDateActions("Chioma"), []);
  const ago = (m: number) => new Date(Date.parse(now) - m * 60000).toISOString();
  return (
    <ChatThread
      matchId="sample-plan"
      person={{
        id: null,
        name: "Chioma",
        deleted: false,
        photo: {
          url: "/samples/palm-tall.jpg",
          width: 800,
          height: 1400,
          crop: { x: 0.5, y: 0.4, zoom: 1 },
        },
      }}
      initial={[
        {
          id: "m1",
          mine: false,
          kind: "text",
          body: "Suya on Saturday? 😄",
          flags: [],
          at: ago(20),
        },
        {
          id: "m2",
          mine: true,
          kind: "text",
          body: "Yes! Let me find somewhere fair for both of us.",
          flags: [],
          at: ago(15),
        },
      ]}
      actions={actions}
      live={false}
      now={now}
      dateActions={dates}
      areas={[
        { name: "Yaba", lat: 6.509, lng: 3.371 },
        { name: "Lekki Phase 1", lat: 6.447, lng: 3.474 },
      ]}
    />
  );
}
