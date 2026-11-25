import type { ReactNode } from "react";
import { cn } from "./cn";

/** Figma: Design system › Badge (Tone). */
export type BadgeTone = "verified" | "compat" | "type" | "neutral";
const TONES: Record<BadgeTone, string> = {
  verified: "bg-brand text-on-brand",
  compat: "bg-highlight text-on-accent",
  type: "bg-accent-soft text-on-accent",
  neutral: "bg-app text-ink",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-label-s whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
