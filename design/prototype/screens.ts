/**
 * The prototype's screens, in journey order. Screens with a `url` are captured from the running
 * app (its preview pages, which never save anything); the rest are design-file images kept in
 * site/ (onboarding steps that need a real database to render).
 * When a feature lands: add or update its screen here, add its taps in flow.json, run
 * `pnpm prototype`, and republish (see README.md).
 */
import type { Page } from "@playwright/test";
import app from "../../src/content/app.json";

export type Who = "out" | "fresh" | "member";
export type Screen = {
  id: string;
  name: string;
  /** Section shown in the prototype's screen list. */
  group: string;
  who: Who;
  url?: string;
  /** Record this long (ms) after the page opens, to show its real motion. */
  anim?: number;

  settle?: number;
  prepare?: (page: Page) => Promise<void>;
};

const D = app.discover.deck;
const openSheet = async (page: Page, button: RegExp | string) => {
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: button }).first().click();
    if (
      await page
        .getByRole("dialog")
        .first()
        .isVisible({ timeout: 1500 })
        .catch(() => false)
    )
      return;
  }
};

export const SCREENS: Screen[] = [
  { id: "welcome", name: "Welcome", group: "Sign up", who: "out", url: "/", anim: 2500 },
  { id: "sign-in", name: "Sign in", group: "Sign up", who: "out", url: "/sign-in", anim: 1800 },
  {
    id: "enter-code",
    name: "Check your email",
    group: "Sign up",
    who: "out",
    url: "/sign-in",
    anim: 1500,
    prepare: async (page) => {
      await page.getByLabel(app.signIn.emailLabel).fill("temi@example.com");
      await page.getByRole("button", { name: app.signIn.submit }).click();
      await page.waitForURL(/sign-in\/code/);
    },
  },
  { id: "consent", name: "Before we start", group: "Onboarding", who: "fresh" },
  { id: "about-you", name: "About you", group: "Onboarding", who: "fresh" },
  { id: "area", name: "Where are you?", group: "Onboarding", who: "fresh" },
  { id: "verification", name: "Verification (coming soon)", group: "Onboarding", who: "fresh" },
  {
    id: "photos",
    name: "Your photos",
    group: "Onboarding",
    who: "fresh",
    url: "/onboarding/photos/sample",
    anim: 1800,
  },
  { id: "prompts", name: "Prompts", group: "Onboarding", who: "fresh" },
  {
    id: "tastes",
    name: "Loves and can't stand",
    group: "Onboarding",
    who: "fresh",
    url: "/onboarding/tastes/sample",
    anim: 1800,
  },
  {
    id: "values",
    name: "What matters to you",
    group: "Onboarding",
    who: "fresh",
    url: "/onboarding/values/sample",
    anim: 1800,
  },
  {
    id: "voice",
    name: "Voice intro",
    group: "Onboarding",
    who: "fresh",
    url: "/onboarding/voice/sample",
    anim: 1800,
  },
  { id: "review", name: "Your finished scrapbook", group: "Onboarding", who: "fresh" },
  {
    id: "discover",
    name: "Discover: Top Picks",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 2500,
  },
  {
    id: "deck",
    name: "Discover: the deck",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: async (page) => {
      await page
        .getByRole("button", { name: D.superLikeName.replace("{name}", "Chioma") })
        .scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 120);
    },
  },
  {
    id: "full-profile",
    name: "Chioma's full profile",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: (page) => openSheet(page, D.seeProfile.replace("{name}", "Chioma")),
  },
  {
    id: "full-profile-more",
    name: "Full profile: % and why",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, D.seeProfile.replace("{name}", "Chioma"));
      await page.getByText(D.why.replace("{list}", "kids and family")).scrollIntoViewIfNeeded();
    },
  },
  {
    id: "note",
    name: "Like with a note, or ⭐ Super Like",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, D.seeProfile.replace("{name}", "Chioma"));
      await page.getByRole("button", { name: D.likeNote }).click();
      await page
        .getByRole("dialog", { name: D.noteTitle })
        .getByRole("textbox")
        .fill("Party jollof, agreed. Suya on Saturday?");
    },
  },
  {
    id: "pick",
    name: "A Top Pick's profile",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: (page) => openSheet(page, app.discover.topPicks.open.replace("{name}", "Bisi")),
  },
  {
    id: "super-liked",
    name: "Tolu Super Liked you",
    group: "Discover",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: async (page) => {
      await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
      await page.waitForTimeout(600);
      await page
        .getByRole("button", { name: D.superLikeName.replace("{name}", "Tolu") })
        .scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 120);
    },
  },
  {
    id: "match",
    name: "It's a match!",
    group: "Discover",
    who: "member",
    url: "/discover/sample/match",
    anim: 3500,
  },
  { id: "chats", name: "Chats", group: "Chats", who: "member", url: "/chats/sample", anim: 1800 },
  {
    id: "chat-new",
    name: "New match: openers",
    group: "Chats",
    who: "member",
    url: "/chats/sample-new",
    anim: 1800,
  },
  {
    id: "chat",
    name: "A chat (with a safety tip)",
    group: "Chats",
    who: "member",
    url: "/chats/sample-chat",
    anim: 1800,
  },
  {
    id: "report",
    name: "Report or block",
    group: "Chats",
    who: "member",
    url: "/chats/sample-chat",
    anim: 1500,
    prepare: (page) => openSheet(page, app.safety.menu),
  },
  {
    id: "chat-quiet",
    name: "A quiet chat: game card",
    group: "Chats",
    who: "member",
    url: "/chats/sample-quiet",
    anim: 1800,
  },
  {
    id: "profile",
    name: "Your profile (scrapbook)",
    group: "Profile",
    who: "member",
    url: "/profile/sample",
    anim: 3000,
  },
  {
    id: "traits",
    name: "About me & My Type",
    group: "Profile",
    who: "member",
    url: "/profile/traits/sample",
    anim: 1800,
  },
  {
    id: "settings",
    name: "Settings",
    group: "Profile",
    who: "member",
    url: "/settings/sample",
    anim: 1800,
  },
  {
    id: "moderation",
    name: "Moderation (staff only)",
    group: "Staff",
    who: "member",
    url: "/moderation/sample",
    anim: 1800,
  },
  {
    id: "offline",
    name: "You're offline",
    group: "Other",
    who: "out",
    url: "/offline.html",
    anim: 1500,
  },
];
