"use client";

import { useMemo, useState } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import { openers } from "@/lib/chats/openers";
import type { ChatActions } from "@/lib/chats/types";

/** Design preview: nothing is sent anywhere. */
export function SampleNewChat({
  now,
  start = false,
  plus = false,
}: { now?: string; start?: boolean; plus?: boolean } = {}) {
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
      extend: async () => new Date(Date.now() + 29 * 3600000).toISOString(),
    }),
    [],
  );
  const prompts = [
    {
      question: "My perfect Lagos Saturday looks like…",
      answer: "Beach in the morning, owambe at night.",
    },
    { question: "Jollof, fried rice or ofada?", answer: "Party jollof. No contest." },
  ];
  // Matched 67 hours ago: 5 hours left to say hi.
  const [clockAt] = useState(() =>
    new Date(Date.parse(now ?? new Date().toISOString()) + 5 * 3600000).toISOString(),
  );
  const ideas = openers({ name: "Chioma", area: "Yaba", sameArea: true, hasVoice: true, prompts });
  return (
    <ChatThread
      matchId="sample-new"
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
      initial={[]}
      actions={actions}
      live={false}
      ideas={ideas}
      now={now}
      prompts={prompts}
      startWithPrompts={start}
      clock={{ expiresAt: clockAt, extended: false, plus }}
    />
  );
}
