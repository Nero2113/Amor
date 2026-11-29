import { cn } from "@/components/ui/cn";

/**
 * Design: "Add a voice intro" (onboarding) and the profile cassette. A cassette with a cream
 * label and two reels; the tape winds from the left reel to the right one as the recording
 * plays (or as you record), and the reels turn while it runs.
 */
function Reel({ tape, spinning }: { tape: number; spinning: boolean }) {
  // `tape` 0–1: how much tape is wound on this reel.
  const r = 4 + tape * 6;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-12 shrink-0" data-reel>
      <circle cx="12" cy="12" r={r} className="fill-[#5A2633] transition-[r] duration-300" />
      <g
        className={cn("origin-center text-highlight", spinning && "animate-reel-spin")}
        style={{ animationPlayState: spinning ? "running" : "paused" }}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="3.6" />
        <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <path d="M12 8.4V5.6M15.1 13.8l2.4 1.4M8.9 13.8l-2.4 1.4" />
      </g>
    </svg>
  );
}

export function Cassette({
  label,
  progress,
  spinning,
  recording = false,
  time,
  className,
}: {
  label: string;
  /** 0–1 through the recording. */
  progress: number;
  spinning: boolean;
  recording?: boolean;
  /** The clock under the window, e.g. "0:12 / 0:30". */
  time: string;
  className?: string;
}) {
  const p = Math.min(1, Math.max(0, progress));
  return (
    <div
      data-testid="cassette"
      data-recording={recording || undefined}
      className={cn(
        "relative rounded-[14px] bg-brand-strong p-3.5 shadow-[0_6px_16px_rgba(46,10,20,0.35)]",
        className,
      )}
    >
      <div className="flex flex-col gap-2 rounded-md bg-[#FFE7B8] px-2.5 pt-2 pb-2.5">
        <span className="flex items-center justify-between gap-2 border-b-[1.5px] border-line-strong pb-1 text-label-s text-ink-brand">
          <span className="truncate">{label}</span>
          {recording && (
            <span className="flex items-center gap-1 text-[#C2261B]">
              <span
                className="size-2.5 animate-pulse rounded-full bg-[#E0302B]"
                aria-hidden="true"
              />
              REC
            </span>
          )}
        </span>
        <div className="flex items-center justify-around rounded-full bg-[#3D1220] px-3 py-1.5">
          <Reel tape={1 - p} spinning={spinning} />
          <span className="relative mx-1.5 h-[3px] flex-1 rounded-sm bg-[#6B3A44]">
            <span
              className="absolute inset-y-0 left-0 rounded-sm bg-highlight/70"
              style={{ width: `${p * 100}%` }}
            />
          </span>
          <Reel tape={p} spinning={spinning} />
        </div>
      </div>
      <p className="mt-2.5 text-center text-label-m text-on-brand tabular-nums">{time}</p>
    </div>
  );
}

export const clock = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
