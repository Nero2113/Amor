"use client";

import { usePathname } from "next/navigation";
import app from "@/content/app.json";
import { backFor } from "@/lib/routing/back";
import { toPublicAppPath } from "@/lib/routing/host";
import { BackButton } from "./BackButton";

/** The back arrow at the top of inner app pages (none on the main tabs). It goes back to where
 *  you came from, or up to the page `backFor` names when opened directly. */
export function PageBack() {
  const fallback = backFor(toPublicAppPath(usePathname()));
  if (!fallback) return null;
  return (
    <div className="-mt-3 mb-1 flex w-full max-w-[60rem] self-stretch lg:-mt-6 lg:self-center">
      <BackButton fallback={fallback} label={app.nav.back}>
        <span aria-hidden="true">‹</span>
      </BackButton>
    </div>
  );
}
