"use client";

import { useEffect, useRef, useState } from "react";
import { clock } from "@/components/voice/Cassette";
import app from "@/content/app.json";
import type { ChatMessage } from "@/lib/chats/types";

const C = app.chats;
const MAX = 60;
/** Opus first (small and clear), then AAC for iPhones that can't record Opus. */
const TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
const round =
  "grid size-11 shrink-0 place-items-center rounded-full text-heading-s focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50";

/** Record a voice note (up to 60 s), then send or discard it. */
export function VoiceNoteRecorder({
  matchId,
  send,
  onSent,
  onError,
  onBusy,
}: {
  matchId: string;
  send: (form: FormData) => Promise<{ message?: ChatMessage; error?: string }>;
  onSent: (m: ChatMessage) => void;
  onError: (message: string) => void;
  /** Recording or holding a take: the message box steps aside. */
  onBusy?: (busy: boolean) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "recording" | "ready" | "sending">("idle");
  useEffect(() => onBusy?.(phase !== "idle"), [phase, onBusy]);
  const [elapsed, setElapsed] = useState(0);
  const take = useRef<{ blob: Blob; seconds: number } | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const frame = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function record() {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia)
      return onError(C.noMic);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      return onError(C.noMic);
    }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      cancelAnimationFrame(frame.current);
      stream.getTracks().forEach((t) => t.stop());
      const seconds = Math.min(MAX, (performance.now() - started.current) / 1000);
      take.current = { blob: new Blob(chunks, { type: r.mimeType || "audio/webm" }), seconds };
      setElapsed(seconds);
      setPhase("ready");
    };
    rec.current = r;
    r.start(250);
    started.current = performance.now();
    setPhase("recording");
    const tick = () => {
      const s = (performance.now() - started.current) / 1000;
      setElapsed(Math.min(MAX, s));
      if (s >= MAX) r.stop();
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  async function sendTake() {
    const t = take.current;
    if (!t) return;
    setPhase("sending");
    const form = new FormData();
    form.set("match", matchId);
    form.set("voice", t.blob, "note");
    form.set("seconds", String(t.seconds));
    try {
      const r = await send(form);
      if (r.message) {
        onSent(r.message);
        take.current = null;
        setPhase("idle");
      } else {
        onError(r.error ?? C.voiceFailed);
        setPhase("ready");
      }
    } catch {
      onError(C.voiceFailed);
      setPhase("ready");
    }
  }

  const time = clock(Math.round(elapsed));
  if (phase === "recording")
    return (
      <>
        <button
          type="button"
          onClick={() => rec.current?.stop()}
          aria-label={C.stopRecording}
          className={`${round} bg-accent text-ink`}
        >
          <span aria-hidden="true">■</span>
        </button>
        <span role="status" className="flex-1 self-center text-label-m text-ink-brand tabular-nums">
          {C.recording.replace("{time}", time)}
        </span>
      </>
    );
  if (phase === "ready" || phase === "sending")
    return (
      <>
        <button
          type="button"
          onClick={() => {
            take.current = null;
            setPhase("idle");
          }}
          aria-label={C.discardVoice}
          disabled={phase === "sending"}
          className={`${round} bg-surface text-ink-muted`}
        >
          <span aria-hidden="true">✕</span>
        </button>
        <button
          type="button"
          onClick={() => void sendTake()}
          disabled={phase === "sending"}
          className="min-h-11 shrink-0 rounded-sm bg-accent px-3 text-label-m text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50"
        >
          {C.sendVoice.replace("{time}", time)}
        </button>
      </>
    );
  return (
    <button
      type="button"
      onClick={() => void record()}
      aria-label={C.record}
      className={`${round} bg-[#FFE7B8] text-ink`}
    >
      <span aria-hidden="true">🎙</span>
    </button>
  );
}
