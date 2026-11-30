"use client";

import { useMemo } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import { SAMPLE_PERSON, sampleThread } from "@/components/chats/sample";
import type { ChatActions } from "@/lib/chats/types";
import { safetyFlags } from "@/lib/safety/patterns";

/** A chat for design previews: sending works on screen, nothing is saved, no server calls. */
export function SampleThread({ now }: { now: string }) {
  const actions = useMemo<ChatActions>(
    () => ({
      sendText: async (_m, body) => ({
        message: {
          id: crypto.randomUUID(),
          mine: true,
          kind: "text",
          body,
          flags: safetyFlags(body),
          at: new Date().toISOString(),
        },
      }),
      newerThan: async () => [],
    }),
    [],
  );
  return (
    <ChatThread
      matchId="sample"
      person={SAMPLE_PERSON}
      initial={sampleThread(new Date(now))}
      actions={actions}
      live={false}
    />
  );
}
