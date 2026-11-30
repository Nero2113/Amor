"use client";

import { useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import { clock } from "@/components/voice/Cassette";
import app from "@/content/app.json";

const C = app.chats;

/** Design: a voice note as a mini cassette: play / pause, the tape running, and its length. */
export function VoiceNote({
  src,
  seconds,
  mine,
}: {
  src?: string;
  seconds: number;
  mine: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const time = clock(seconds);
  return (
    <span
      data-testid="voice-note"
      className="inline-flex min-w-[12rem] items-center gap-3 align-middle"
    >
      <button
        type="button"
        disabled={!src}
        aria-label={playing ? C.pauseNote : C.playNote.replace("{time}", time)}
        onClick={() => {
          const a = audio.current;
          if (!a) return;
          if (a.paused) void a.play().catch(() => setPlaying(false));
          else a.pause();
        }}
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full text-heading-s focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50",
          mine ? "bg-white/15 text-white" : "bg-[#FFE7B8] text-ink",
        )}
      >
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
      </button>
      <span aria-hidden="true" className="flex flex-1 flex-col gap-1.5">
        <span
          className={cn(
            "relative h-1.5 overflow-hidden rounded-full",
            mine ? "bg-white/25" : "bg-line",
          )}
        >
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              mine ? "bg-white" : "bg-accent",
            )}
            style={{ width: `${Math.min(100, (at / Math.max(1, seconds)) * 100)}%` }}
          />
        </span>
        <span className="text-label-s">🎙 {time}</span>
      </span>
      {src && (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- a voice note a member recorded; no captions exist
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          data-testid="voice-note-audio"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setAt(0);
          }}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        />
      )}
    </span>
  );
}
