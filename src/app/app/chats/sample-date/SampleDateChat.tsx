"use client";

import { useMemo } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import { HomeSafe } from "@/components/dates/HomeSafe";
import { sampleDateActions, sampleProposal } from "@/components/dates/sample";
import type { ChatActions } from "@/lib/chats/types";

/** Design preview: Chioma proposed a date; pick a time; "Home safe?" after an earlier date. */
export function SampleDateChat({ now }: { now: string }) {
  const actions = useMemo<ChatActions>(
    () => ({ sendText: async () => ({ error: "Preview only." }), newerThan: async () => [] }),
    [],
  );
  const plan = useMemo(() => sampleProposal(now, "Chioma"), [now]);
  const dates = useMemo(() => sampleDateActions("Chioma", plan), [plan]);
  const ago = (m: number) => new Date(Date.parse(now) - m * 60000).toISOString();
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <HomeSafe
        checkins={[
          {
            planId: "00000000-0000-4000-8000-000000000699",
            otherName: "Chioma",
            spotName: "Lagoon Café",
          },
        ]}
        answer={async () => ({ ok: true })}
      />
      <ChatThread
        matchId="sample-date"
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
            body: "How about the beach? 🏖️",
            flags: [],
            at: ago(5),
          },
        ]}
        actions={actions}
        live={false}
        now={now}
        plan={plan}
        dateActions={dates}
        areas={[
          { name: "Yaba", lat: 6.509, lng: 3.371 },
          { name: "Lekki Phase 1", lat: 6.447, lng: 3.474 },
        ]}
      />
    </div>
  );
}
