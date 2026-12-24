"use client";

import { useMemo } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import { SAMPLE_PERSON, sampleThread } from "@/components/chats/sample";
import type { ChatActions } from "@/lib/chats/types";
import app from "@/content/app.json";
import { safetyFlags } from "@/lib/safety/patterns";
import { sampleDateActions } from "@/components/dates/sample";

/** A chat for design previews: sending works on screen, nothing is saved, no server calls. */
export function SampleThread({
  now,
  quiet = false,
  openPlan = false,
}: {
  now: string;
  quiet?: boolean;
  openPlan?: boolean;
}) {
  const actions = useMemo<ChatActions>(
    () => ({
      sendText: async (_m, body, replyTo, quote) => ({
        message: {
          id: crypto.randomUUID(),
          mine: true,
          kind: "text",
          body,
          ...(replyTo ? { replyTo } : {}),
          ...(quote ? { promptQuote: quote } : {}),
          flags: safetyFlags(body),
          at: new Date().toISOString(),
        },
      }),
      newerThan: async () => [],
      // Previews keep everything on screen: nothing is uploaded or saved.
      sendPhoto: async (form) => {
        const file = form.get("photo") as File;
        const caption = String(form.get("caption") ?? "");
        return {
          message: {
            id: crypto.randomUUID(),
            mine: true,
            kind: "photo",
            mediaUrl: URL.createObjectURL(file),
            width: 800,
            height: 1000,
            ...(caption ? { body: caption } : {}),
            flags: [],
            at: new Date().toISOString(),
          },
        };
      },
      // The real chat has voice notes, so the preview shows the mic too (kept on screen only).
      sendVoice: async (form) => {
        const file = form.get("voice") as File;
        return {
          message: {
            id: crypto.randomUUID(),
            mine: true,
            kind: "voice",
            voiceUrl: URL.createObjectURL(file),
            seconds: Number(form.get("seconds")) || 1,
            flags: [],
            at: new Date().toISOString(),
          },
        };
      },
      react: async () => ({}),
      hide: async () => ({}),
      unsend: async () => ({}),
    }),
    [],
  );
  return (
    <ChatThread
      matchId="sample"
      person={{ ...SAMPLE_PERSON, id: "00000000-0000-4000-8000-0000000000c2" }}
      // A quiet chat: the same messages, two days ago.
      initial={sampleThread(new Date(Date.parse(now) - (quiet ? 2 * 24 * 60 * 60 * 1000 : 0)))}
      now={now}
      dateActions={sampleDateActions("Tolu")}
      actions={actions}
      live={false}
      prompts={[
        { question: "My toxic trait is…", answer: "I'll say 5 minutes and mean 25." },
        {
          question: "Best suya spot, fight me:",
          answer: "Glover Court. I will not be taking questions.",
        },
      ]}
      initialExtras={{ reactions: [], theirs: { deliveredUpTo: now, readUpTo: now } }}
      openPlan={openPlan}
      safety={{
        report: async (_p, form) => {
          const reason = String(form.get("reason") ?? "");
          if (!reason) return { error: app.safety.needReason };
          return {
            sent: reason === "danger" || reason === "underage" ? "urgent" : "normal",
            blocked: form.get("alsoBlock") === "on",
          };
        },
        block: async () => ({ ok: true }),
      }}
    />
  );
}
