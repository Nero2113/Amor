"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { clock } from "./Cassette";

const fill = (s: string, name: string) => s.replace("{name}", name);

/**
 * The scrapbook's cassette strip. With a recording it's a play button: tap to hear the voice
 * intro, with the tape running along underneath; the reels speed up while it plays.
 */
export function CassetteStrip({
  src,
  durationS,
  name,
  reel,
  children,
}: {
  src?: string;
  durationS?: number;
  name: string;
  /** The reel drawing (shared with the server-rendered scrapbook). */
  reel: ReactNode;
  /** What the strip says when there's no recording. */
  children: ReactNode;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const base =
    "flex items-center gap-3 rounded-md bg-brand-strong px-4 py-3 text-label-s text-on-brand";
  if (!src || !durationS)
    return (
      <div data-testid="cassette" className={base}>
        {reel}
        <span className="flex-1 text-center">{children}</span>
        {reel}
      </div>
    );
  return (
    <button
      type="button"
      data-testid="cassette"
      data-playing={playing || undefined}
      onClick={() => {
        const a = audio.current;
        if (a) void (a.paused ? a.play() : a.pause());
      }}
      className={cn(
        base,
        "relative w-full cursor-pointer overflow-hidden text-left transition-transform hover:-rotate-[0.6deg] active:scale-[0.99]",
        playing && "[&_[data-reel]]:[animation-duration:1.2s]",
      )}
    >
      {reel}
      <span className="flex flex-1 items-center justify-center gap-2 tabular-nums">
        <span
          aria-hidden="true"
          className="grid size-6 place-items-center rounded-full bg-highlight text-[0.7rem] text-on-accent"
        >
          {playing ? "❚❚" : "▶"}
        </span>
        {/* The spoken name starts with what the button does, then the words people see. */}
        <span className="sr-only">
          {playing ? app.profile.pauseVoice : fill(app.profile.playVoice, name)}:{" "}
        </span>
        {app.profile.voice} · {playing || at ? `${clock(at)} / ` : ""}
        {clock(durationS)}
      </span>
      {reel}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1 origin-left bg-highlight/80"
        style={{ transform: `scaleX(${Math.min(1, at / durationS)})` }}
      />
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- a spoken intro the member recorded; no captions exist */}
      <audio
        ref={audio}
        src={src}
        preload="none"
        hidden
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
        onTimeUpdate={(e) => setAt(Math.min(durationS, e.currentTarget.currentTime))}
      />
    </button>
  );
}
