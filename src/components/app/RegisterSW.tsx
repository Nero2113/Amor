"use client";

import { useEffect } from "react";

/** Registers the service worker (public/sw.js) in production builds. Rendered only inside the app. */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Non-fatal: the app works without offline support.
    });
  }, []);
  return null;
}
