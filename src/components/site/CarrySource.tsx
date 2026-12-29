"use client";

import { useEffect } from "react";
import { SOURCE_COOKIE, cleanSource } from "@/lib/marketing/source";

/** The website and the app are on different addresses, so the app can't see the website's
 *  cookie. If a visitor arrived on the website from a tagged link, add the tag to every link
 *  to the app (the Join buttons), and the app remembers it in turn. */
export function CarrySource({ app }: { app: string }) {
  useEffect(() => {
    const raw = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${SOURCE_COOKIE}=`))
      ?.slice(SOURCE_COOKIE.length + 1);
    const source = cleanSource(raw ? decodeURIComponent(raw) : null);
    if (!source) return;
    const tag = () => {
      for (const a of document.querySelectorAll<HTMLAnchorElement>(`a[href^="${app}"]`)) {
        const url = new URL(a.href);
        if (url.searchParams.has("from")) continue;
        url.searchParams.set("from", source);
        a.href = url.toString();
      }
    };
    tag();
    // Pages change without a full reload; tag the new page's links too.
    const seen = new MutationObserver(tag);
    seen.observe(document.body, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, [app]);
  return null;
}
