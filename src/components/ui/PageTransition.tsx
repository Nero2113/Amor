import { ViewTransition, type ReactNode } from "react";

/**
 * Smooth page changes: the old page fades up and out, the new one fades up and in. "default"
 * covers both cases: a layout's content being swapped (update) and whole pages (exit/enter).
 * Headers, tab bars and the drifting wallpaper sit outside, so they stay put.
 * (React's ViewTransition; browsers without support simply switch instantly.)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition default="page">{children}</ViewTransition>;
}
