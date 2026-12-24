import type { SVGProps } from "react";

/** Same 24px line icons as the design file (design/scripts/02-components.js). Colour = currentColor. */
const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

/**
 * The five tab icons are Amor's own "Lagos sunset" doodles (owner's pick, option A):
 * a sunrise over the lagoon, a heart with Cupid's arrow, a calendar with a heart (Dates),
 * two chat bubbles with a heart, and a face in a gele. `active` fills the accent shape with sunset coral.
 * Paths are shared with the design file (design/scripts/02-components.js, TAB_ICONS).
 */
export const TAB_ICONS = {
  sunrise: {
    line: "M5.5 15a6.5 6.5 0 0 1 13 0M12 4.5v2M5.8 8.3l1.4 1.4M18.2 8.3l-1.4 1.4M2.5 15h2M19.5 15h2M3 18.6c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0",
    accent: "M5.5 15a6.5 6.5 0 0 1 13 0Z",
  },
  "cupid-heart": {
    line: "M12 19s-6.2-3.9-8-7.4C2.8 9 4.4 6 7.3 6c1.8 0 3.1.9 4.7 2.7C13.6 6.9 14.9 6 16.7 6c2.9 0 4.5 3 3.3 5.6C18.2 15.1 12 19 12 19ZM2.5 21.5 5.8 18.2M18.2 5.8l3.3-3.3M21.5 2.5h-3.2M21.5 2.5v3.2",
    accent:
      "M12 19s-6.2-3.9-8-7.4C2.8 9 4.4 6 7.3 6c1.8 0 3.1.9 4.7 2.7C13.6 6.9 14.9 6 16.7 6c2.9 0 4.5 3 3.3 5.6C18.2 15.1 12 19 12 19Z",
  },
  "date-calendar": {
    line: "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5ZM4 9.5h16M8.5 3v4M15.5 3v4M12 17.5s-2.8-1.7-2.8-3.4c0-.9.7-1.6 1.5-1.6.5 0 1 .3 1.3.7.3-.4.8-.7 1.3-.7.8 0 1.5.7 1.5 1.6 0 1.7-2.8 3.4-2.8 3.4Z",
    accent:
      "M12 17.5s-2.8-1.7-2.8-3.4c0-.9.7-1.6 1.5-1.6.5 0 1 .3 1.3.7.3-.4.8-.7 1.3-.7.8 0 1.5.7 1.5 1.6 0 1.7-2.8 3.4-2.8 3.4Z",
  },
  "love-chat": {
    line: "M3 6.5A2.5 2.5 0 0 1 5.5 4h8A2.5 2.5 0 0 1 16 6.5v4a2.5 2.5 0 0 1-2.5 2.5H8.5l-4 3.3V13A2.5 2.5 0 0 1 3 10.5ZM16.5 9h2A2.5 2.5 0 0 1 21 11.5v4a2.5 2.5 0 0 1-1.5 2.3V21l-3.3-2.5H13A2.5 2.5 0 0 1 10.5 16v-.5",
    accent:
      "M9.5 10.8s-2.3-1.4-2.3-2.8c0-.8.6-1.4 1.3-1.4.4 0 .8.2 1 .6.2-.4.6-.6 1-.6.7 0 1.3.6 1.3 1.4 0 1.4-2.3 2.8-2.3 2.8Z",
  },
  gele: {
    line: "M8.6 11.5a3.4 3.4 0 1 0 6.8 0M6.3 10.2C6.3 6.7 8.8 4 12 4s5.7 2.7 5.7 6.2c-1.6-.9-3.6-1.4-5.7-1.4s-4.1.5-5.7 1.4ZM16.6 5.4 19 3.8M17.6 7.2l2.6-.5M5 21c1-2.8 3.8-4.5 7-4.5s6 1.7 7 4.5",
    accent: "M6.3 10.2C6.3 6.7 8.8 4 12 4s5.7 2.7 5.7 6.2c-1.6-.9-3.6-1.4-5.7-1.4s-4.1.5-5.7 1.4Z",
  },
} as const;
export type TabIconName = keyof typeof TAB_ICONS;
export type TabIconProps = SVGProps<SVGSVGElement> & { active?: boolean };

const tabIcon = (name: TabIconName) =>
  function TabIcon({ active, ...p }: TabIconProps) {
    return (
      <svg {...base} data-icon={name} {...p}>
        {active && <path data-accent d={TAB_ICONS[name].accent} fill="#FF6B4A" stroke="none" />}
        <path d={TAB_ICONS[name].line} />
      </svg>
    );
  };

export const DiscoverIcon = tabIcon("sunrise");
export const LikesIcon = tabIcon("cupid-heart");
export const DatesIcon = tabIcon("date-calendar");
export const ChatsIcon = tabIcon("love-chat");
export const ProfileIcon = tabIcon("gele");
export const PenIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16ZM13.5 6.5l4 4" />
  </svg>
);
export const MenuIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const ChevronDownIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
