import type { CSSProperties } from "react";

const HEARTS: Array<[left: number, delay: number, sway: number]> = [
  [30, 0, 24],
  [55, 1.6, -18],
  [70, 3.1, 14],
  [42, 4.2, -26],
];

/** Little coral hearts drifting up behind the hero card. Decorative; hidden with reduced motion. */
export function FloatingHearts() {
  return (
    <>
      {HEARTS.map(([left, delay, sway]) => (
        <svg
          key={left}
          data-testid="floating-heart"
          data-motion-decor=""
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute bottom-[30%] size-[22px] animate-heart-up fill-accent opacity-0"
          style={
            {
              left: `${left}%`,
              animationDelay: `${delay}s`,
              "--sway": `${sway}px`,
            } as CSSProperties
          }
        >
          <path d="M12 21s-7.5-4.6-9.6-9C.9 8.6 3 5 6.6 5c2.1 0 3.6 1.2 5.4 3.2C13.8 6.2 15.3 5 17.4 5 21 5 23.1 8.6 21.6 12 19.5 16.4 12 21 12 21z" />
        </svg>
      ))}
    </>
  );
}
