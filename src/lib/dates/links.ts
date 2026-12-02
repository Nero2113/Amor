type Place = { name: string; area: string };

/** A web search for the spot (reviews, photos, its Instagram): only its name and area are sent. */
export function lookUpLink(p: Place): string {
  return `https://www.google.com/search?${new URLSearchParams({ q: `${p.name} ${p.area} Lagos` })}`;
}

/** The spot in a maps app (Google Maps on the web, or the phone's own maps app). */
export function mapsLink(p: Place): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${p.name}, ${p.area}, Lagos` })}`;
}
