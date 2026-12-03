"use client";

import { useEffect, useState } from "react";
import app from "@/content/app.json";

const N = app.dates.night;

/** Design: the Friday date-night banner on Discover (a strip of fairy-light tape). The count is
 *  rounded down to 10 and only shown from 20, so it never points at anyone. */
export function DateNight({
  initial,
  city = "Lagos",
  refresh,
}: {
  initial: number | null;
  city?: string;
  /** Asks for the count again about every minute while the page is open (previews leave it out). */
  refresh?: () => Promise<number | null>;
}) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    if (!refresh) return;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh().then(setCount, () => {});
    };
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [refresh]);
  const line =
    count != null && count >= 20
      ? N.banner.replace("{n}", String(count)).replace("{city}", city)
      : N.bannerQuiet.replace("{city}", city);
  return (
    <section
      data-testid="date-night"
      className="animate-rise relative -rotate-[0.4deg] overflow-hidden rounded-[3px] bg-ink-brand px-4 py-3 text-app shadow-[0_4px_12px_rgba(46,10,20,0.25)]"
    >
      <p
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 top-1 truncate text-[10px] tracking-[0.6em] text-[#FFD66B]"
      >
        ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦ • ✦
      </p>
      <p aria-live="polite" className="mt-2 text-label-l">
        <span aria-hidden="true">🌙 </span>
        {line}
      </p>
      <p className="text-body-s opacity-85">{N.bannerSub}</p>
    </section>
  );
}
