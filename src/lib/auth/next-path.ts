/**
 * After sign-in we send people back to the page they wanted (the `next` query value).
 * That value comes from the address bar, so anyone can craft it: only accept a plain
 * path on the app itself, never another site, and never the sign-in pages (a loop).
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/discover"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  // Backslashes, control characters and encoded slashes can trick browsers into another site.
  if (/[\\\u0000-\u001f\u007f]/.test(raw) || /%2f|%5c/i.test(raw)) return fallback;
  const base = "http://amor.invalid";
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base) return fallback;
  const p = url.pathname;
  if (p === "/sign-in" || p.startsWith("/sign-in/")) return fallback;
  if (p === "/app" || p.startsWith("/app/")) return fallback;
  return p + url.search + url.hash;
}
