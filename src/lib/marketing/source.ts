/** Where a new member came from (a post, a creator, a flyer): the `?from=` tag on the link they
 *  followed, or standard utm tags. Kept in a cookie on first visit, saved when they sign up. */
export const SOURCE_COOKIE = "amor_src";
/** How long the first tag is remembered (90 days, in seconds). */
export const SOURCE_MAX_AGE = 60 * 60 * 24 * 90;
const MAX = 64;

/** A safe form of a tag: lowercase letters, digits, dot, dash and underscore; at most 64 long. */
export function cleanSource(raw: string | null | undefined): string | null {
  const s = (raw ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, MAX)
    .replace(/[-.]+$/g, "");
  return s || null;
}

/** The tag in a link's query: `from`, else `utm_source` (+ `utm_campaign`). */
export function sourceFrom(params: URLSearchParams): string | null {
  const own = cleanSource(params.get("from"));
  if (own) return own;
  const utm = cleanSource(params.get("utm_source"));
  if (!utm) return null;
  const campaign = cleanSource(params.get("utm_campaign"));
  return cleanSource(campaign ? `${utm}-${campaign}` : utm);
}
