"use client";

import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";

/**
 * Amor's doodle curtain (owner's pick): on a page change a band of doodle wallpaper sweeps
 * across the screen and the new page is revealed behind it (CSS in globals.css; the band is
 * <DoodleCurtain/>). Keyed by the address, so only real page changes play it: data loading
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

/** The curtain band: waits off-screen; page changes sweep it across (view-transition-name). */
export function DoodleCurtain() {
  return <div aria-hidden="true" data-doodle-curtain className="doodle-curtain" />;
}
