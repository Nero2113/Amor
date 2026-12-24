"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { cityText } from "@/lib/cities/copy";
import { FormError, SubmitButton } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { StepState } from "@/lib/onboarding/actions";
import { removeVoice, saveVoice } from "@/lib/voice/actions";
import type { VoiceIntro } from "@/lib/voice/data";
import { Cassette, clock } from "./Cassette";

const V = app.onboarding.steps.voice;
const MAX = 30;
const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
/** Opus first (small and clear), then AAC for iPhones that can't record Opus. */
const TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];

type Take = { blob: Blob; url: string; durationS: number };
type Phase = "idle" | "recording" | "take" | "saved";

/**
 * Record a voice intro onto the cassette: up to 30 seconds with a countdown, listen back,
 * record again, then tape it in. Works the same on phones and computers; without a
 * microphone it explains and the step can be skipped.
 */
export function VoiceRecorder({
  initial,
  name,
  next,
  doneLabel,
  city = "Lagos",
}: {
  /** On Edit profile: one "Done" button whatever the state (saving happens as you go). */
  doneLabel?: string;
  initial: VoiceIntro | null;
  name: string;
  /** The member's city, for the tip ("your perfect {city} weekend"). */
  city?: string;
  /** The step's "carry on" action (server action), if this sits in onboarding. */
  next?: (prev: StepState) => Promise<StepState>;
}) {
  const [saved, setSaved] = useState(initial);
  const [take, setTake] = useState<Take | null>(null);
  const [phase, setPhase] = useState<Phase>(initial ? "saved" : "idle");
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState("");
  const [busy, startTransition] = useTransition();
  const [carried, carryOn] = useActionState(next ?? (async (p: StepState) => p), {});
  const recorder = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const frame = useRef(0);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function record() {
    setError(undefined);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia)
      return setError(V.unsupported);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      return setError(V.noMic);
    }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      cancelAnimationFrame(frame.current);
      stream.getTracks().forEach((t) => t.stop());
      const durationS = Math.min(MAX, (performance.now() - started.current) / 1000);
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      if (take) URL.revokeObjectURL(take.url);
      setTake({ blob, url: URL.createObjectURL(blob), durationS });
      setElapsed(durationS);
      setPosition(0);
      setPhase("take");
      setStatus("");
    };
    recorder.current = rec;
    rec.start(250);
    started.current = performance.now();
    setPhase("recording");
    setStatus(V.recording);
    const tick = () => {
      const s = (performance.now() - started.current) / 1000;
      setElapsed(Math.min(MAX, s));
      if (s >= MAX) rec.stop();
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  const stop = () => recorder.current?.state === "recording" && recorder.current.stop();

  function togglePlay() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  }

  function save() {
    if (!take) return;
    const form = new FormData();
    const ext = take.blob.type.includes("mp4")
      ? "m4a"
      : take.blob.type.includes("ogg")
        ? "ogg"
        : "webm";
    form.set("voice", take.blob, `voice.${ext}`);
    form.set("durationS", String(take.durationS));
    startTransition(async () => {
      const r = await saveVoice(form);
      setError(r.error);
      if (r.voice) {
        setSaved(r.voice);
        URL.revokeObjectURL(take.url);
        setTake(null);
        setPhase("saved");
        setPosition(0);
        setStatus("");
      }
    });
  }

  function remove() {
    startTransition(async () => {
      const r = await removeVoice();
      setSaved(r.voice);
      setPhase("idle");
      setElapsed(0);
      setPosition(0);
    });
  }

  const src = phase === "take" ? take?.url : phase === "saved" ? saved?.url : undefined;
  const length =
    phase === "take" ? (take?.durationS ?? 0) : phase === "saved" ? (saved?.durationS ?? 0) : MAX;
  const progress = phase === "recording" ? elapsed / MAX : length ? position / length : 0;
  const time =
    phase === "recording"
      ? `${clock(elapsed)} / ${clock(MAX)}`
      : phase === "idle"
        ? `0:00 / ${clock(MAX)}`
        : `${clock(position)} / ${clock(length)}`;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <Cassette
        className="-rotate-[1.5deg] animate-drop-in"
        label={fill(V.label, { name })}
        progress={progress}
        spinning={phase === "recording" || playing}
        recording={phase === "recording"}
        time={time}
      />
      <p role="status" className="sr-only">
        {status}
      </p>

      {phase === "recording" && (
        <p className="text-center text-label-m text-ink-brand tabular-nums" aria-hidden="true">
          {fill(V.left, { s: Math.max(0, Math.ceil(MAX - elapsed)) })}
        </p>
      )}

      {src && (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- a spoken intro the member records themselves; no captions exist
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          data-testid="voice-audio"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setPosition(0);
          }}
          onTimeUpdate={(e) => setPosition(Math.min(length, e.currentTarget.currentTime))}
          hidden
        />
      )}

      <div className="flex flex-wrap items-center justify-center gap-4">
        {phase === "idle" && (
          <Button type="button" size="lg" onClick={record}>
            <span className="size-3 rounded-full bg-[#C2261B]" aria-hidden="true" />
            {V.record}
          </Button>
        )}
        {phase === "recording" && (
          <Button type="button" size="lg" variant="secondary" onClick={stop}>
            <span className="size-3 rounded-[2px] bg-ink" aria-hidden="true" />
            {V.stop}
          </Button>
        )}
        {(phase === "take" || phase === "saved") && (
          <>
            <Button type="button" variant="secondary" onClick={togglePlay}>
              {playing ? V.pause : V.play}
            </Button>
            <Button type="button" variant="ghost" onClick={record} disabled={busy}>
              {V.again}
            </Button>
          </>
        )}
        {phase === "saved" && (
          <Button type="button" variant="ghost" onClick={remove} disabled={busy}>
            {V.remove}
          </Button>
        )}
      </div>

      {phase === "take" && (
        <Button type="button" size="lg" onClick={save} disabled={busy} className="self-center">
          {V.save}
        </Button>
      )}
      {phase === "saved" && (
        <p role="status" className="text-center text-label-s text-ink-brand">
          {V.saved}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="-rotate-1 self-center rounded-[3px] bg-[#FFD9CC] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]"
        >
          {error}
        </p>
      )}
      {next && (
        <form action={carryOn} className="mt-auto flex flex-col items-center gap-3 pt-4">
          <FormError message={carried.error} />
          {doneLabel ? (
            <SubmitButton>{doneLabel}</SubmitButton>
          ) : phase === "saved" ? (
            <SubmitButton>{app.onboarding.next}</SubmitButton>
          ) : (
            <Button type="submit" variant="ghost" disabled={phase === "recording"}>
              {V.skip}
            </Button>
          )}
        </form>
      )}
      {phase === "idle" && !error && (
        <p className="-rotate-1 self-start rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]">
          {cityText(V.tips, city)}
        </p>
      )}
    </div>
  );
}
