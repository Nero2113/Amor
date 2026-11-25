/** Decorative sunset motif (stripes + glowing circles). Hidden from screen readers. */
export function SunsetPattern({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 342 480"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern
          id="amor-stripes"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="14" height="28" fill="#8A3346" opacity="0.35" />
        </pattern>
      </defs>
      <rect width="342" height="480" fill="#6B1D2F" />
      <rect width="342" height="480" fill="url(#amor-stripes)" />
      <circle cx="103" cy="154" r="72" fill="#FF6B4A" opacity="0.85" />
      <circle cx="246" cy="336" r="44" fill="#FF6B4A" opacity="0.85" />
    </svg>
  );
}
