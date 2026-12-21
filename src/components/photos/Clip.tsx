"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

const C = app.clips;

/**
 * A member's short clip filling its box: muted, looping and inline, like a moving photo.
 * With `sound`, a button turns the sound on and off. People who ask their phone for less motion
 * get a still first frame and a play button instead of autoplay.
 */
export function Clip({
  src,
  label,
  sound = false,
  className,
}: {
  src: string;
  label: string;
  sound?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [audible, setAudible] = useState(false);
  const [still, setStill] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // set on the element too: phones only autoplay clips that are muted
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(calm);
    if (!calm) v.play().catch(() => setStill(true)); // low-power mode etc.: offer a play button
  }, [src]);

  useEffect(() => {
    if (ref.current) ref.current.muted = !audible;
  }, [audible]);

  return (
    <div className={cn("absolute inset-0", className)}>
      <video
        ref={ref}
        src={src}
        aria-label={label}
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="size-full object-cover"
      />
      {still && (
        <button
          type="button"
          aria-label={playing ? C.pause : C.play}
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            if (v.paused) v.play().catch(() => {});
            else v.pause();
          }}
          className="absolute inset-0 grid place-items-center focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-focus"
        >
          {!playing && (
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-full bg-ink/60 text-heading-s text-white"
            >
              ▶
            </span>
          )}
        </button>
      )}
      {sound && (
        <button
          type="button"
          aria-pressed={audible}
          aria-label={C.sound}
          onClick={(e) => {
            e.stopPropagation();
            setAudible((a) => !a);
            if (ref.current?.paused) ref.current.play().catch(() => {});
          }}
          className="absolute right-1.5 bottom-1.5 grid size-11 place-items-center rounded-full bg-ink/60 text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span aria-hidden="true">{audible ? "🔊" : "🔇"}</span>
        </button>
      )}
    </div>
  );
}
