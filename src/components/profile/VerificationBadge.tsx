import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

/**
 * The verification mark on a profile. Members who pass verification get an ink "rubber stamp", pressed on
 * at a slight angle; everyone else gets a gold sticker saying they're not verified yet, so
 * people always know who has proved who they are.
 */
export function VerificationBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span
      data-testid="verified-stamp"
      className="inline-flex -rotate-[4deg] items-center gap-1 rounded-[4px] border-[3px] border-double border-brand px-2 py-0.5 text-label-s tracking-wide text-ink-brand uppercase opacity-90 mix-blend-multiply"
    >
      {app.profile.verified}
    </span>
  ) : (
    <span
      data-testid="not-verified"
      className={cn(
        "relative inline-flex rotate-[2deg] items-center rounded-[2px] bg-highlight px-3 py-1 text-label-s text-on-accent shadow-[0_2px_5px_rgba(46,10,20,0.18)]",
        "before:absolute before:-top-1.5 before:left-1/2 before:h-2.5 before:w-7 before:-translate-x-1/2 before:-rotate-6 before:bg-[#FFD9CC]/90 before:content-['']",
      )}
    >
      {app.profile.notVerified}
    </span>
  );
}
