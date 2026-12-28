import { safeNextPath } from "./next-path";

/** App pages only members can open (public app paths, e.g. /discover, not /app/discover). */
/** Includes other members' profiles (/people/…), which need a finished profile to view. */
const TABS = [
  "/discover",
  "/likes",
  "/dates",
  "/chats",
  "/profile",
  "/settings",
  "/people",
  "/events",
  "/check-in",
  "/o",
  "/mixers",
  "/plus",
  "/city",
];
/** Staff areas (moderation, venues) and organisers (profile or not), and the ban / suspension
 *  screens need signing in too. */
const MEMBERS_ONLY = [
  ...TABS,
  "/onboarding",
  "/moderation",
  "/venues",
  "/organise",
  "/studio",
  "/banned",
  "/suspended",
];
/** Pages for anyone, signed out or not, never redirected: Pay for me links (/pay/<token>), opened by people
 *  without an Amor account. */
const OPEN_TO_ALL = ["/pay"];
/** Screens that only make sense when signed out. */
const SIGNED_OUT_ONLY = ["/", "/sign-in"];

const under = (path: string, prefix: string) =>
  prefix === "/" ? path === "/" : path === prefix || path.startsWith(`${prefix}/`);

/**
 * The proxy's quick check on every app page. It only looks at whether a session cookie
 * is valid; pages still check the member themselves before showing private data.
 */
export function appAccess({
  path,
  search,
  signedIn,
  codeSent = false,
  onboarded = true,
}: {
  path: string;
  search: string;
  signedIn: boolean;
  /** True when the sign-in cookie from the email step is present. */
  codeSent?: boolean;
  /** From the login token (app_metadata.onboarded, set by the database). */
  onboarded?: boolean;
}): "allow" | { redirect: string } {
  if (OPEN_TO_ALL.some((p) => under(path, p))) return "allow";
  if (!signedIn && MEMBERS_ONLY.some((p) => under(path, p))) {
    return { redirect: `/sign-in?next=${encodeURIComponent(path + search)}` };
  }
  if (signedIn && !onboarded) {
    if (TABS.some((p) => under(path, p)) || SIGNED_OUT_ONLY.some((p) => under(path, p)))
      return { redirect: "/onboarding" };
    return "allow";
  }
  if (signedIn && under(path, "/onboarding")) return { redirect: "/discover" };
  if (signedIn && SIGNED_OUT_ONLY.some((p) => under(path, p))) {
    return { redirect: safeNextPath(new URLSearchParams(search).get("next")) };
  }
  if (path === "/sign-in/code" && !codeSent) return { redirect: "/sign-in" };
  return "allow";
}
