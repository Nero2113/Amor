"use client";

import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";
import { toPublicAppPath } from "@/lib/routing/host";
import { WAVE_DOODLES } from "./wave-doodles";

/**
 * Amor's doodle wave (owner's request): on a page change a wave of doodles washes over the
 * screen and the new page is revealed behind it (CSS in globals.css and wave.css; the wave is
 * <DoodleWave/>). Keyed by the address, so only real page changes play it: data loading
 * in on the same page doesn't. Wrap the page area including its background.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  // The same key on the server (internal /app/... path) and in the browser (public path),
  // otherwise React rebuilds the page after loading.
  const pathname = toPublicAppPath(usePathname());
  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}

const TONES = { cream: "text-[#FFEDE4]", gold: "text-highlight", blush: "text-[#FFD9CC]" } as const;

/**
 * The wave: a wavy coral-to-wine wash carrying 32 plain line doodles. It waits off-screen; on a
 * page change each part sweeps across on its own path (view-transition layers, see wave.css).
 */
export function DoodleWave() {
  return (
    <div aria-hidden="true" data-doodle-wave className="doodle-wave">
      {WAVE_DOODLES.map((d, i) => (
        <span
          key={d.name}
          data-wave-doodle
          className={`doodle-wave-item ${TONES[d.tone]}`}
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
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dangerouslySetInnerHTML={{ __html: d.svg }}
          />
        </span>
      ))}
    </div>
  );
}
