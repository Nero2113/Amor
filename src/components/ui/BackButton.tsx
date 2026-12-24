"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Goes back to where you came from (e.g. a Discover card), or to `fallback` when opened directly. */
export function BackButton({
  fallback,
  label,
  children,
}: {
  fallback: string;
  /** Accessible name, when the children are only an arrow. */
  label?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <a
      href={fallback}
      aria-label={label}
      onClick={(e) => {
        if (window.history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className="grid min-h-11 min-w-11 place-items-center rounded-full text-heading-m text-ink transition-colors hover:bg-ink/5"
    >
      {children}
    </a>
  );
}
