import { ViewTransition, type ReactNode } from "react";

/**
 * Amor's page turn: the old page turns away like a scrapbook page, uncovering the new one
 * (CSS in globals.css). Wrap the whole page area including its background, so the turning
 * page looks like paper. "default" covers both a layout's content being swapped (update) and
 * whole pages (exit/enter).
 * Headers, tab bars and the drifting wallpaper sit outside, so they stay put.
 * (React's ViewTransition; browsers without support simply switch instantly.)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition default="page">{children}</ViewTransition>;
}
