const TABS = new Set(["/discover", "/likes", "/dates", "/chats", "/profile"]);
/** Pages whose natural "back" isn't their parent in the address. */
const SPECIAL: Record<string, string> = {
  "/settings": "/profile",
  "/events": "/dates",
  "/check-in": "/events",
};

/** Where the in-app back arrow leads from `path` when there's no history to go back to
 *  (null on the main tabs, which have no arrow). */
export function backFor(path: string): string | null {
  const clean = path.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/";
  if (TABS.has(clean) || clean === "/") return null;
  if (SPECIAL[clean]) return SPECIAL[clean];
  const parent = clean.slice(0, clean.lastIndexOf("/"));
  return parent || null;
}
