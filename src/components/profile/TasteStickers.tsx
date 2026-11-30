import { cn } from "@/components/ui/cn";
import type { Taste } from "@/lib/tastes/data";

const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2", "rotate-[-1.5deg]"];

/** "Loves" or "Can't stand": a labelled row of stickers (emoji + word). */
export function TasteStickers({
  label,
  tastes,
  kind,
}: {
  label: string;
  tastes: Taste[];
  kind: "love" | "hate";
}) {
  if (!tastes.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label-s text-ink-muted" aria-hidden="true">
        {label}
      </span>
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {tastes.map((t, i) => (
          <li
            key={t.id}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.14)]",
              kind === "love" ? "bg-[#FFD9CC]" : "bg-[#E8E0F5]",
              TILTS[i % TILTS.length],
            )}
          >
            <span aria-hidden="true">{t.emoji}</span> {t.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
