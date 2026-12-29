// Amor's bespoke doodle set: original line drawings on a 24×24 grid, stroke only
// (drawn with stroke-width ≈1.6, round caps/joins). Used by scripts/make-pattern.mjs.
// To add a doodle: add an entry here, run `pnpm pattern`, check design/exports/doodles-sheet.png.
export const DOODLES = {
  // ---------- Lagos food and drink ----------
  "jollof-pot":
    '<path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 11c0-3 3-5 6-5s6 2 6 5"/><path d="M2 12h2M20 12h2"/><path d="M9 2.5c0 1 1 1 1 2M14 2.5c0 1 1 1 1 2"/>',
  suya: '<path d="M3 21 21 3"/><circle cx="8" cy="16" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="16" cy="8" r="2.2"/>',
  "puff-puff":
    '<path d="M3 13h18a9 6 0 0 1-18 0z"/><circle cx="8" cy="10" r="3"/><circle cx="14.5" cy="9.5" r="3"/><circle cx="11.5" cy="5.5" r="2.5"/>',
  "agege-bread":
    '<path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v9H4z"/><path d="M8 8l2 3M12 8l2 3M16 8l1.5 2.5"/>',
  dodo: '<ellipse cx="12" cy="15" rx="9" ry="4.5"/><path d="M6.5 13.5c.5-1.5 2-2 3-1.2.8.7.3 2.1-1 2.4-1.2.3-2.3-.3-2-1.2zM11 11.5c.6-1.4 2.2-1.8 3.1-1 .8.8.2 2.2-1.1 2.4-1.3.2-2.3-.5-2-1.4zM14.5 14.5c.5-1.4 2.1-1.9 3-1.1.8.7.3 2.1-1 2.4-1.2.3-2.3-.4-2-1.3z"/><path d="M8 5c1 1.5 1 3 0 4M12 4c1 1.5 1 3 0 4M16 5c1 1.5 1 3 0 4"/>',
  zobo: '<path d="M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/><path d="M8 12h8"/><circle cx="12" cy="16" r="1.6"/>',
  chapman:
    '<path d="M7 7h10l-1.5 14h-7z"/><path d="M13 7l3-5"/><circle cx="16.5" cy="8" r="2"/><path d="M10 12h.01M12 15h.01M11 18h.01"/>',
  "ata-rodo":
    '<path d="M12 9c-4 0-7 3.5-7 7 0 3 3 5 7 5s7-2 7-5c0-3.5-3-7-7-7z"/><path d="M12 9c0-2.5 1-4 3.5-5"/><path d="M12 9c-1.5-1-3-1-4 0"/><path d="M8.5 14c.5-1 1.5-1.5 2.5-1.5"/>',
  // ---------- Lagos places and getting around ----------
  danfo:
    '<path d="M3 7h15l3 4v6H3z"/><path d="M5 9h3v3H5zM10 9h3v3h-3zM15 9h2l2 3h-4z"/><path d="M3 14h18"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  keke: '<path d="M4 16V9a3 3 0 0 1 3-3h7l4 5v5"/><path d="M8 9h5v3H8z"/><path d="M18 12h2v4"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  "third-mainland":
    '<path d="M2 9h20"/><path d="M3 9c2 4 4 4 6 0M9 9c2 4 4 4 6 0M15 9c2 4 4 4 6 0"/><path d="M3 9v8M9 9v8M15 9v8M21 9v8"/><path d="M2 20c2-1 4 1 6 0s4 1 6 0 4 1 6 0"/>',
  "beach-umbrella":
    '<path d="M3 11a9 7 0 0 1 18 0z"/><path d="M8 11c0-4 2-6 4-7M16 11c0-4-2-6-4-7"/><path d="M12 11v10M7 21h10"/>',
  "palm-tree":
    '<path d="M12 22c0-5 1-9 0-13"/><path d="M12 9C9 6 5 6 3 8M12 9c3-3 7-3 9-1M12 9c-2-4-1-7 1-8M12 9c-4-1-6 1-7 4M12 9c4-1 6 1 7 4"/>',
  sunset:
    '<path d="M5 15a7 7 0 0 1 14 0"/><path d="M3 15h18M6 18h12M9 21h6"/><path d="M12 4v2M5 8l1.5 1.5M19 8l-1.5 1.5"/>',
  // ---------- Culture and owambe ----------
  gele: '<circle cx="12" cy="15" r="4.5"/><path d="M6 12c-1-5 3-9 8-8.5 3 .3 5 2.5 4.5 5.5"/><path d="M6 12c3-2.5 9-3.5 12.5-3"/><path d="M9 6.5c2-1.5 5-1.5 7 0"/><path d="M18.5 9c1.5-.5 2.5-2 2-3.5-1.5 0-3 1-3.5 2.5"/><path d="M10 15h.01M14 15h.01M10.5 17.5c1 .7 2 .7 3 0"/>',
  fila: '<path d="M5 16c0-6 3-9 8-9 4 0 6 3 6 7"/><path d="M4 16h16"/><path d="M13 7l-2 9"/>',
  "talking-drum": '<path d="M6 3h12l-4 9 4 9H6l4-9z"/><path d="M8 3l4 9 4-9M8 21l4-9 4 9"/>',
  shekere:
    '<path d="M12 21c4 0 6-3 6-7s-3-7-6-7-6 3-6 7 2 7 6 7z"/><path d="M10 7V4h4v3"/><circle cx="9" cy="13" r=".8"/><circle cx="12" cy="11" r=".8"/><circle cx="15" cy="13" r=".8"/><circle cx="10.5" cy="16.5" r=".8"/><circle cx="13.5" cy="16.5" r=".8"/>',
  "hand-fan":
    '<path d="M12 20 4 8a10 10 0 0 1 16 0z"/><path d="M12 20 8 6M12 20V5M12 20l4-14"/><path d="M12 20v2"/>',
  "money-spray":
    '<path d="M3 9.5 14 6l2 6.5L5 16z"/><circle cx="9.5" cy="11" r="1.8"/><path d="M8 18.5 19 15l2 6.5"/><path d="M17 3l1 1.5M20 4.5l-1.5 1M21 8h-1.5"/>',
  "party-popper":
    '<path d="M3 21l5-12 7 7z"/><path d="M14 6c1-2 3-2 4-1M17 10c2 0 3 1 3 3M11 4c0-1 1-2 2-2"/><path d="M20 4h.01M21 8h.01M16 2h.01"/>',
  // ---------- Romance and date nights ----------
  rings:
    '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M13 5l2-2 2 2-2 3z"/>',
  rose: '<path d="M12 4c3 0 5 2 5 5s-2 5-5 5-5-2-5-5 2-5 5-5z"/><path d="M12 7c-1.5 0-2 1-2 2s1 2 2 2 2-1 2-3"/><path d="M12 14v8"/><path d="M12 18c-2-2-4-2-5-1 1 2 3 2 5 1z"/>',
  kiss: '<path d="M3 12c2-3 4-4 6-3 1 .5 2 .5 3 0 1-.5 2-.5 3 0 2-1 4 0 6 3-2 3-5 5-9 5s-7-2-9-5z"/><path d="M3 12c3 1 6 1 9 0s6-1 9 0"/>',
  "cupid-heart":
    '<path d="M12 19s-6-3.8-7.6-7.4C3.2 8.8 5 6 7.8 6c1.7 0 2.9 1 4.2 2.5C13.3 7 14.5 6 16.2 6 19 6 20.8 8.8 19.6 11.6 18 15.2 12 19 12 19z"/><path d="M3 21 21 3"/><path d="M17 3h4v4"/><path d="M3 21l1-3M3 21l3-1"/>',
  "love-letter":
    '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m3 8 9 6 9-6"/><path d="M12 3.5c-.6-.7-1.8-.6-2 .3-.3 1 1.2 1.8 2 2.4.8-.6 2.3-1.4 2-2.4-.2-.9-1.4-1-2-.3z"/>',
  "two-hearts":
    '<path d="M9 17s-5-3-6.3-6C1.7 8.7 3.2 6.5 5.4 6.5c1.4 0 2.4.8 3.6 2 1.1-1.2 2.1-2 3.5-2 2.2 0 3.7 2.2 2.7 4.5C13.9 14 9 17 9 17z"/><path d="M17 11.5c.6-.7 1.6-.8 2.3-.3.9.6.9 1.9.2 2.9-.9 1.3-2.5 2.4-2.5 2.4s-1.6-1.1-2.4-2.4"/>',
  toast:
    '<path d="M5 3h5l-.6 6a1.9 1.9 0 0 1-3.8 0z"/><path d="M8 11v8M6 19h4"/><path d="M14 3h5l-.6 6a1.9 1.9 0 0 1-3.8 0z"/><path d="M16.5 11v8M14.5 19h4"/><path d="M12 2v2M10.5 5 9.8 4.3M13.5 5l.7-.7"/>',
  "chat-heart":
    '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M12 13s-3-1.8-3.4-3.4C8.3 8.4 9.2 7.5 10.3 7.5c.7 0 1.2.4 1.7 1 .5-.6 1-1 1.7-1 1.1 0 2 .9 1.7 2.1C15 11.2 12 13 12 13z"/>',
  "phone-heart":
    '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 19h2"/><path d="M12 14s-3-1.8-3.4-3.4C8.3 9.4 9.2 8.5 10.3 8.5c.7 0 1.2.4 1.7 1 .5-.6 1-1 1.7-1 1.1 0 2 .9 1.7 2.1C15 12.2 12 14 12 14z"/>',
  "friday-date":
    '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="M12 17.5s-2.5-1.5-2.8-2.8c-.2-1 .5-1.7 1.4-1.7.6 0 1 .3 1.4.8.4-.5.8-.8 1.4-.8.9 0 1.6.7 1.4 1.7-.3 1.3-2.8 2.8-2.8 2.8z"/>',
  ticket:
    '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M15 7v2M15 11v2M15 15v2"/><path d="M8.5 10l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2z"/>',
  "music-notes":
    '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M9 9l10-2"/>',
  guitar:
    '<circle cx="9" cy="15" r="5"/><circle cx="9" cy="15" r="1.5"/><path d="M12.5 11.5 20 4"/><path d="M18.5 2.5l3 3"/><path d="M7 17l3-3"/>',
  headphones:
    '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
  karaoke:
    '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0"/><path d="M12 17v4M9 21h6"/>',
  popcorn:
    '<path d="M6 9h12l-2 12H8z"/><path d="M10 9l.5 12M14 9l-.5 12"/><path d="M6 9a2 2 0 0 1 2-3 2.5 2.5 0 0 1 4-1 2.5 2.5 0 0 1 4 1 2 2 0 0 1 2 3"/>',
  cinema:
    '<path d="M3 9h18v11H3z"/><path d="M3 9l1.5-5h16.5L19.5 9"/><path d="M8 4l-2 5M13 4l-2 5M18 4l-2 5"/>',
  "ice-cream":
    '<path d="M7.5 12 12 22l4.5-10"/><path d="M6 12a6 6 0 0 1 12 0z"/><path d="M8 12c1-1 2 1 3 0s2 1 3 0 2 1 3 0"/><circle cx="12" cy="4" r="1.5"/>',
  cake: '<path d="M5 12h14v8H5z"/><path d="M5 15c2 1.5 4 1.5 7 0s5-1.5 7 0"/><path d="M9 12V9M12 12V8M15 12V9"/><path d="M9 7h.01M12 6h.01M15 7h.01"/>',
  gift: '<path d="M4 10h16v10H4z"/><path d="M3 7h18v3H3z"/><path d="M12 7v13"/><path d="M12 7c-2-4-6-3-4 0M12 7c2-4 6-3 4 0"/>',
  "high-heel":
    '<path d="M2 18.5h7.5c3.5 0 5.5-7.5 10-7.5 1.3 0 2.2 1 2.2 2.2 0 1.7-1.4 2.8-3 2.8"/><path d="M2 18.5c0-2.5 1.6-4.3 4-4.8"/><path d="M18.5 16v5.5"/>',
  lipstick: '<path d="M9 21h6v-9H9z"/><path d="M10 12V7l4-3v8"/><path d="M9 15h6"/>',
  sunglasses: '<path d="M3 10h18"/><path d="M4 10h6v3a3 3 0 0 1-6 0zM14 10h6v3a3 3 0 0 1-6 0z"/>',
  camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  "heart-balloon":
    '<path d="M12 16s-5-3-6.3-6C4.7 7.7 6.2 5.5 8.4 5.5c1.4 0 2.4.8 3.6 2 1.2-1.2 2.2-2 3.6-2 2.2 0 3.7 2.2 2.7 4.5C17 13 12 16 12 16z"/><path d="M12 16c1 2-1 3 0 6"/>',
  "moon-stars":
    '<path d="M15 3a8 8 0 1 0 6 13A7 7 0 0 1 15 3z"/><path d="M6 4l.8 1.6 1.7.2-1.3 1.2.3 1.7L6 7.9l-1.5.8.3-1.7-1.3-1.2 1.7-.2z"/>',
  "coffee-date":
    '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M10.5 4.5c-.5-.6-1.5-.5-1.7.3-.2.8 1 1.5 1.7 2 .7-.5 1.9-1.2 1.7-2-.2-.8-1.2-.9-1.7-.3z"/>',
  // ---------- Scenes (larger, more detailed) ----------
  "dinner-for-two":
    '<path d="M2 15h20M5 15v6M19 15v6"/><path d="M7 7h3l-.4 3.6a1.1 1.1 0 0 1-2.2 0z"/><path d="M8.5 11.6V15"/><path d="M14 7h3l-.4 3.6a1.1 1.1 0 0 1-2.2 0z"/><path d="M15.5 11.6V15"/><path d="M12 15v-4"/><path d="M12 11c-.8-1 0-2.2 0-3 .8.8 1 2 0 3z"/><path d="M11 13h2"/>',
  "lagos-skyline":
    '<path d="M1 21h22"/><path d="M3 21V13h3v8M6 21V9h4v12M10 21V5l2-2 2 2v16M14 21V11h3v10M17 21V8h4v13"/><path d="M7.5 11h1M7.5 14h1M11.5 8h1M11.5 11h1M11.5 14h1M18.5 11h1M18.5 14h1"/>',
  bouquet:
    '<path d="M8 13l4 9 4-9"/><path d="M9.5 16.5h5"/><circle cx="8" cy="8" r="2.5"/><circle cx="12" cy="5.5" r="2.5"/><circle cx="16" cy="8" r="2.5"/><circle cx="12" cy="10.5" r="2.2"/><path d="M5 11c1 0 2 .5 3 2M19 11c-1 0-2 .5-3 2"/>',
  teddy:
    '<circle cx="12" cy="9" r="5"/><circle cx="7.5" cy="5" r="2"/><circle cx="16.5" cy="5" r="2"/><path d="M8 13.5c-2 1-3 3-3 5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2c0-2.5-1-4.5-3-5.5"/><path d="M10.5 8h.01M13.5 8h.01M11 10.5c.6.5 1.4.5 2 0"/><path d="M12 17s-1.6-1-1.8-1.8c-.1-.6.3-1 .8-1 .4 0 .7.2 1 .5.3-.3.6-.5 1-.5.5 0 .9.4.8 1-.2.8-1.8 1.8-1.8 1.8z"/>',
  "love-lock":
    '<path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 21s-6.5-4-7.6-7.6C3.6 10.8 5.2 9 7.4 9c1.9 0 3.3 1 4.6 2.5C13.3 10 14.7 9 16.6 9c2.2 0 3.8 1.8 3 4.4C18.5 17 12 21 12 21z"/><path d="M12 14v2.5"/>',
  selfie:
    '<rect x="7" y="2" width="11" height="17" rx="2"/><circle cx="10.5" cy="9" r="1.8"/><circle cx="14.5" cy="9" r="1.8"/><path d="M8.5 15c.5-1.8 1.2-2.6 2-2.6s1.5.8 2 2.6M12.5 15c.5-1.8 1.2-2.6 2-2.6s1.5.8 2 2.6"/><path d="M4 22l3-5"/><path d="M12.5 5.5h.01"/>',
  vinyl:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6"/><path d="M6.5 9.5a6 6 0 0 1 3-3M17.5 14.5a6 6 0 0 1-3 3"/>',
  "fan-dancer":
    '<circle cx="12" cy="4" r="2"/><path d="M12 6v7l-3 8M12 13l3 8"/><path d="M12 8l-4 2-2-3M12 8l4 1"/><path d="M16 9l3-4a4 4 0 0 1 3 3z"/><path d="M8 21h2M14 21h2"/>',
  "lekki-boat":
    '<path d="M2 15h20l-3 4H5z"/><path d="M12 15V3l7 9h-7"/><path d="M12 6 7 12h5"/><path d="M1 22c2-1 4 1 6 0s4 1 6 0 4 1 6 0 3 .5 4 0"/>',
  "palm-wine":
    '<path d="M7 9c-2 2-3 5-3 7.5C4 19.5 7.5 21 12 21s8-1.5 8-4.5C20 14 19 11 17 9z"/><path d="M7 9h10M9 9V6h6v3"/><path d="M4.5 15c3 1 12 1 15 0"/><path d="M15 3c1 0 2 1 2 2"/>',
  // ---------- Date spots (Phase 6A) ----------
  "picture-frame":
    '<rect x="3" y="3" width="18" height="15" rx="1"/><rect x="6" y="6" width="12" height="9"/><path d="M6 15l4-4 3 3 2-2 3 3"/><circle cx="15.5" cy="8.5" r="1.2"/><path d="M9 21l1.5-3M15 21l-1.5-3"/>',
  "theatre-masks":
    '<path d="M3 3h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M5.5 6h.01M9.5 6h.01"/><path d="M5.5 10c1 1 3 1 4 0"/><path d="M12 9h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M14.5 12h.01M18.5 12h.01"/><path d="M14.5 17c1-1 3-1 4 0"/>',
  "shopping-bags":
    '<path d="M3 9h11l-1 12H4z"/><path d="M6 9V7a2.5 2.5 0 0 1 5 0v2"/><path d="M14 12h7l-1 9h-6"/><path d="M16 12v-1.5a1.5 1.5 0 0 1 3 0V12"/>',
  // Hotels on the date map (owner, 2026-12-23).
  "hotel-stay":
    '<path d="M5 21V6h14v15"/><path d="M3 21h18"/><path d="M9.5 21v-3.5h5V21M8.5 17.5h7"/><path d="M8 9h2M14 9h2M8 12.5h2M14 12.5h2"/><path d="M12 6V2.5l3 1.2-3 1.2"/>',
};
