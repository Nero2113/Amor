"use client";

import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";
import { WAVE_DOODLES } from "./wave-doodles";

/**
 * Amor's doodle wave (owner's request): on a page change a wave of doodles washes over the
 * screen and the new page is revealed behind it (CSS in globals.css and wave.css; the wave is
 * <DoodleWave/>). Keyed by the address, so only real page changes play it: data loading
 * in on the same page doesn't. Wrap the page area including its background.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}

const TONES = {
  cream: "bg-[#FFF8F3] text-ink-brand ring-accent",
  gold: "bg-highlight text-ink-brand ring-[#FFF8F3]",
  coral: "bg-accent text-ink ring-[#FFF8F3]",
} as const;

/**
 * The wave: a wavy coral-to-wine wash carrying 24 doodle stickers. It waits off-screen; on a
 * page change each part sweeps across on its own path (view-transition layers, see wave.css).
 */
export function DoodleWave() {
  return (
    <div aria-hidden="true" data-doodle-wave className="doodle-wave">
      {WAVE_DOODLES.map((d, i) => (
        <span
          key={d.name}
          data-wave-doodle
          className={`doodle-wave-item ring-[3px] ${TONES[d.tone]}`}
          style={{
            top: `${d.y}%`,
            left: `calc(-${d.x}vw - ${d.size}px)`,
            width: d.size,
            height: d.size,
            viewTransitionName: `amor-wave-${i}`,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            dangerouslySetInnerHTML={{ __html: d.svg }}
          />
        </span>
      ))}
    </div>
  );
}
