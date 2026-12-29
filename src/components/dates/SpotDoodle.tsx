import { cn } from "@/components/ui/cn";
import { KIND_DOODLE, SPOT_DOODLES } from "./spot-doodles";

/** Paper colours for the stamp behind each kind's doodle (brand tints, dark ink on all). */
const TINT: Record<string, string> = {
  cafe: "bg-[#FFE7B8]",
  eatery: "bg-[#FFD9CC]",
  restaurant: "bg-[#FFD9CC]",
  grill: "bg-highlight",
  lounge: "bg-[#F3C6D0]",
  bar: "bg-[#F3C6D0]",
  cinema: "bg-[#FFE7B8]",
  gallery: "bg-[#DDEBDD]",
  theatre: "bg-[#F3C6D0]",
  park: "bg-[#DDEBDD]",
  beach: "bg-[#D6ECF0]",
  mall: "bg-[#FFE7B8]",
  hotel: "bg-[#E8DDF3]",
};

/** Design: a spot's kind as a taped-on stamp with its own doodle (decorative; the kind is also
 *  written next to it). */
export function SpotDoodle({
  kind,
  className,
  tilt = 0,
}: {
  kind: string;
  className?: string;
  tilt?: number;
}) {
  const path = SPOT_DOODLES[KIND_DOODLE[kind] ?? ""] ?? "";
  return (
    <span
      aria-hidden="true"
      data-testid="spot-doodle"
      data-doodle={KIND_DOODLE[kind]}
      style={{ rotate: `${tilt}deg` }}
      className={cn(
        "relative grid shrink-0 place-items-center rounded-[4px] border-2 border-dashed border-ink/15 shadow-[0_2px_6px_rgba(46,10,20,0.15)]",
        TINT[kind] ?? "bg-surface",
        className ?? "size-16",
      )}
    >
      <span className="absolute -top-1.5 left-1/2 h-3 w-8 -translate-x-1/2 -rotate-3 bg-surface/70" />
      <svg
        viewBox="0 0 24 24"
        className="size-[62%] text-ink"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: path }}
      />
    </span>
  );
}
