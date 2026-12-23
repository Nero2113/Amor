import app from "@/content/app.json";
import { cn } from "./cn";

/** The heart pin: a coral map pin with a heart cut out ("someone near you, somewhere to meet"). */
export function LogoPin({
  className,
  heart = "#FFFFFF",
  plus = false,
}: {
  className?: string;
  heart?: string;
  /** Amor Plus: the heart turns gold, with two little sparkle doodles. */
  plus?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 74 100"
      data-testid="logo-pin"
      data-plus={plus || undefined}
      role={plus ? "img" : undefined}
      aria-label={plus ? app.nav.plusStar : undefined}
      aria-hidden={plus ? undefined : true}
      className={cn("h-[1.1em] w-auto shrink-0 overflow-visible", className)}
    >
      {plus && <title>{app.nav.plusStar}</title>}
      <path d="M37 98 C37 98 4 62 4 37 A33 33 0 0 1 70 37 C70 62 37 98 37 98Z" fill="#FF6B4A" />
      <path
        d="M37 52 C29 46 23 41 23 34 A7 7 0 0 1 37 31 A7 7 0 0 1 51 34 C51 41 45 46 37 52Z"
        fill={plus ? "#FFD66B" : heart}
      />
      {plus && (
        <g stroke="#E8A23A" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M66 6v14M59 13h14" />
          <path d="M8 4v8M4 8h8" />
        </g>
      )}
    </svg>
  );
}

/** Amor's logo: the heart pin beside "amor". Sized by the surrounding text (text-heading-l and so on);
 *  `onBrand` for dark wine backgrounds. Screen readers read "Amor". */
export function Logo({
  className,
  onBrand = false,
  plus = false,
}: {
  className?: string;
  onBrand?: boolean;
  /** Amor Plus members: the pin's heart turns gold (with two sparkles). */
  plus?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.25em] font-black tracking-[-0.03em]",
        onBrand ? "text-on-brand-accent" : "text-ink-brand",
        className,
      )}
    >
      <LogoPin heart={onBrand ? "#6B1D2F" : "#FFFFFF"} plus={plus} />
      <span>amor</span>
    </span>
  );
}
