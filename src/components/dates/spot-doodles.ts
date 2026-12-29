/**
 * Each kind of date spot has its own doodle from Amor's doodle set (design/doodles.mjs, 24×24,
 * stroke only). Copied here so the app doesn't import design files; a unit test keeps them equal.
 */
export const SPOT_DOODLES: Record<string, string> = {
  "coffee-date":
    '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M10.5 4.5c-.5-.6-1.5-.5-1.7.3-.2.8 1 1.5 1.7 2 .7-.5 1.9-1.2 1.7-2-.2-.8-1.2-.9-1.7-.3z"/>',
  "puff-puff":
    '<path d="M3 13h18a9 6 0 0 1-18 0z"/><circle cx="8" cy="10" r="3"/><circle cx="14.5" cy="9.5" r="3"/><circle cx="11.5" cy="5.5" r="2.5"/>',
  "dinner-for-two":
    '<path d="M2 15h20M5 15v6M19 15v6"/><path d="M7 7h3l-.4 3.6a1.1 1.1 0 0 1-2.2 0z"/><path d="M8.5 11.6V15"/><path d="M14 7h3l-.4 3.6a1.1 1.1 0 0 1-2.2 0z"/><path d="M15.5 11.6V15"/><path d="M12 15v-4"/><path d="M12 11c-.8-1 0-2.2 0-3 .8.8 1 2 0 3z"/><path d="M11 13h2"/>',
  suya: '<path d="M3 21 21 3"/><circle cx="8" cy="16" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="16" cy="8" r="2.2"/>',
  vinyl:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6"/><path d="M6.5 9.5a6 6 0 0 1 3-3M17.5 14.5a6 6 0 0 1-3 3"/>',
  toast:
    '<path d="M5 3h5l-.6 6a1.9 1.9 0 0 1-3.8 0z"/><path d="M8 11v8M6 19h4"/><path d="M14 3h5l-.6 6a1.9 1.9 0 0 1-3.8 0z"/><path d="M16.5 11v8M14.5 19h4"/><path d="M12 2v2M10.5 5 9.8 4.3M13.5 5l.7-.7"/>',
  cinema:
    '<path d="M3 9h18v11H3z"/><path d="M3 9l1.5-5h16.5L19.5 9"/><path d="M8 4l-2 5M13 4l-2 5M18 4l-2 5"/>',
  "picture-frame":
    '<rect x="3" y="3" width="18" height="15" rx="1"/><rect x="6" y="6" width="12" height="9"/><path d="M6 15l4-4 3 3 2-2 3 3"/><circle cx="15.5" cy="8.5" r="1.2"/><path d="M9 21l1.5-3M15 21l-1.5-3"/>',
  "theatre-masks":
    '<path d="M3 3h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M5.5 6h.01M9.5 6h.01"/><path d="M5.5 10c1 1 3 1 4 0"/><path d="M12 9h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M14.5 12h.01M18.5 12h.01"/><path d="M14.5 17c1-1 3-1 4 0"/>',
  "palm-tree":
    '<path d="M12 22c0-5 1-9 0-13"/><path d="M12 9C9 6 5 6 3 8M12 9c3-3 7-3 9-1M12 9c-2-4-1-7 1-8M12 9c-4-1-6 1-7 4M12 9c4-1 6 1 7 4"/>',
  "beach-umbrella":
    '<path d="M3 11a9 7 0 0 1 18 0z"/><path d="M8 11c0-4 2-6 4-7M16 11c0-4-2-6-4-7"/><path d="M12 11v10M7 21h10"/>',
  "shopping-bags":
    '<path d="M3 9h11l-1 12H4z"/><path d="M6 9V7a2.5 2.5 0 0 1 5 0v2"/><path d="M14 12h7l-1 9h-6"/><path d="M16 12v-1.5a1.5 1.5 0 0 1 3 0V12"/>',
  "hotel-stay":
    '<path d="M5 21V6h14v15"/><path d="M3 21h18"/><path d="M9.5 21v-3.5h5V21M8.5 17.5h7"/><path d="M8 9h2M14 9h2M8 12.5h2M14 12.5h2"/><path d="M12 6V2.5l3 1.2-3 1.2"/>',
};

export const KIND_DOODLE: Record<string, string> = {
  cafe: "coffee-date",
  eatery: "puff-puff",
  restaurant: "dinner-for-two",
  grill: "suya",
  lounge: "vinyl",
  bar: "toast",
  cinema: "cinema",
  gallery: "picture-frame",
  theatre: "theatre-masks",
  park: "palm-tree",
  beach: "beach-umbrella",
  mall: "shopping-bags",
  hotel: "hotel-stay",
};
