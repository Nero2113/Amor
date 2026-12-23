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
    id: "plan-spots",
    name: "Plan a date: spots for you both",
    group: "Dates",
    who: "member",
    url: "/chats/sample-plan",
    anim: 1800,
    prepare: (page) => openSheet(page, app.dates.planButton),
  },
  {
    id: "plan-map",
    name: "Plan a date: the map",
    group: "Dates",
    who: "member",
    url: "/chats/sample-plan",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, app.dates.planButton);
      await page.getByRole("tab", { name: app.dates.tabs.map }).click();
      await page.getByTestId("spot-pin").first().click();
    },
  },
  {
    id: "plan-times",
    name: "Plan a date: up to 3 times",
    group: "Dates",
    who: "member",
    url: "/chats/sample-plan",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, app.dates.planButton);
      await page
        .getByRole("button", { name: app.dates.choose.replace("{spot}", "Suya Spot") })
        .click();
      await page.getByRole("tab", { name: app.dates.tabs.times }).click();
      await page.getByTestId("day").nth(1).click();
      await page.getByLabel(app.dates.startLabel).selectOption({ label: "2:00pm" });
      await page.getByRole("button", { name: app.dates.addTime }).click();
      await page.getByLabel(app.dates.startLabel).selectOption({ label: "6:00pm" });
      await page.getByRole("button", { name: app.dates.addTime }).click();
    },
  },
  {
    id: "date-sent",
    name: "Your plan, sent",
    group: "Dates",
    who: "member",
    url: "/chats/sample-plan",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, app.dates.planButton);
      await page
        .getByRole("button", { name: app.dates.choose.replace("{spot}", "Suya Spot") })
        .click();
      await page.getByRole("tab", { name: app.dates.tabs.times }).click();
      await page.getByTestId("day").nth(1).click();
      await page.getByRole("button", { name: app.dates.addTime }).click();
      await page.getByRole("button", { name: app.dates.send.replace("{name}", "Chioma") }).click();
    },
  },
  {
    id: "date-proposed",
    name: "Chioma suggested a date (and Home safe?)",
    group: "Dates",
    who: "member",
    url: "/chats/sample-date",
    anim: 1800,
    // Scroll so Chioma's three times are in view (the Home safe? note sits above).
    prepare: async (page) => {
      await page
        .getByTestId("date-card")
        .getByRole("button", { name: /pm$/ })
        .last()
        .scrollIntoViewIfNeeded();
    },
  },
  {
    id: "date-set",
    name: "Date set: directions, tell a friend",
    group: "Dates",
    who: "member",
    url: "/chats/sample-date",
    anim: 1500,
    prepare: async (page) => {
      await page.getByTestId("date-card").getByRole("button", { name: /pm$/ }).nth(1).click();
      await page.getByTestId("date-card").scrollIntoViewIfNeeded();
    },
  },
  {
    id: "home-safe-help",
    name: "Home safe? I need help",
    group: "Dates",
    who: "member",
    url: "/chats/sample-date",
    anim: 1500,
    prepare: (page) => openSheet(page, app.dates.homeSafe.help),
  },
  {
    id: "date-night",
    name: "Friday date night on Discover",
    group: "Date night",
    who: "member",
    url: "/discover/sample?night=140",
    anim: 2000,
  },
  {
    id: "chat-night",
    name: "Foodie Friday game in a chat",
    group: "Date night",
    who: "member",
    url: "/chats/sample-night",
    anim: 1800,
  },
  {
    id: "whats-on",
    name: "What's on: Lagos events",
    group: "Events",
    who: "member",
    url: "/events/sample",
    anim: 2000,
  },
  {
    id: "check-in",
    name: "Check in with the event's code",
    group: "Events",
    who: "member",
    url: "/check-in/sample",
    anim: 1500,
    prepare: async (page) => {
      await page.getByLabel(app.events.codeLabel).fill("K7MQ3P");
      await page.getByRole("button", { name: app.events.submit }).click();
      await page.getByRole("status").waitFor();
    },
  },
  {
    id: "both-at",
    name: "You were both at… (on a profile)",
    group: "Events",
    who: "member",
    url: "/discover/sample",
    anim: 1500,
    prepare: async (page) => {
      await openSheet(page, D.seeProfile.replace("{name}", "Chioma"));
      await page.getByTestId("both-at").scrollIntoViewIfNeeded();
    },
  },
  {
    id: "organise-apply",
    name: "Organisers: apply",
    group: "Events",
    who: "member",
    url: "/organise/sample",
    anim: 1800,
  },
  {
    id: "organise",
    name: "Organisers: your events",
    group: "Events",
    who: "member",
    url: "/organise/sample",
    anim: 1800,
    prepare: async (page) => {
      const O = app.organise;
      await page.getByLabel(O.fields.name).fill("Tobi");
      await page.getByLabel(O.fields.organisation).fill("Lagos Vibes");
      await page.getByLabel(O.fields.phone).fill("08031234567");
      await page.getByLabel(O.fields.link, { exact: false }).fill("https://example.com/vibes");
      await page.getByRole("button", { name: O.apply }).click();
      await page.getByRole("button", { name: "Preview: approve" }).click();
      await page.getByTestId("org-event").first().waitFor();
    },
  },
  {
    id: "poster",
    name: "Organisers: the QR poster",
    group: "Events",
    who: "member",
    url: "/organise/sample",
    anim: 1500,
    prepare: async (page) => {
      const O = app.organise;
      await page.getByLabel(O.fields.name).fill("Tobi");
      await page.getByLabel(O.fields.organisation).fill("Lagos Vibes");
      await page.getByLabel(O.fields.phone).fill("08031234567");
      await page.getByLabel(O.fields.link, { exact: false }).fill("https://example.com/vibes");
      await page.getByRole("button", { name: O.apply }).click();
      await page.getByRole("button", { name: "Preview: approve" }).click();
      await openSheet(page, O.poster);
    },
  },
  {
    id: "mixer",
    name: "Amor Mixer: pick your ticket",
    group: "Mixers",
    who: "member",
    url: "/mixers/sample",
    anim: 1800,
  },
  {
    id: "mixer-ticket",
    name: "Your ticket (after Paystack)",
    group: "Mixers",
    who: "member",
    url: "/mixers/sample?paid=amor_sample",
    anim: 1500,
    prepare: async (page) => {
      await page.getByTestId("ticket").waitFor({ timeout: 10_000 });
    },
  },
  {
    id: "mixer-vip",
    name: "VIP: who's coming, sit with…",
    group: "Mixers",
    who: "member",
    url: "/mixers/sample?as=vip",
    anim: 1500,
    prepare: async (page) => {
      await page.getByRole("heading", { name: app.mixers.vip.title }).scrollIntoViewIfNeeded();
    },
  },
  {
    id: "purchases",
    name: "Purchases and receipts",
    group: "Mixers",
    who: "member",
    url: "/settings/purchases/sample",
    anim: 1500,
  },
  {
    id: "likes-free",
    name: "Likes you (free: how many)",
    group: "Amor Plus",
    who: "member",
    url: "/likes/sample",
    anim: 1800,
  },
  {
    id: "plus",
    name: "Amor Plus: ₦6,000 a month",
    group: "Amor Plus",
    who: "member",
    url: "/plus/sample",
    anim: 1800,
  },
  {
    id: "plus-active",
    name: "Your Plus (renews by card)",
    group: "Amor Plus",
    who: "member",
    url: "/plus/sample?as=plus",
    anim: 1500,
  },
  {
    id: "likes-plus",
    name: "Likes you with Plus",
    group: "Amor Plus",
    who: "member",
    url: "/likes/sample?plus=1",
    anim: 1800,
  },
  {
    id: "discover-plus",
    name: "Super Likes left and Boost",
    group: "Amor Plus",
    who: "member",
    url: "/discover/sample?plus=1",
    anim: 1500,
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
    id: "profile-edit",
    name: "Edit profile",
    group: "Profile",
    who: "member",
    url: "/profile/edit/sample",
    anim: 1800,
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
    id: "venues",
    name: "Venues (staff): date spots",
    group: "Staff",
    who: "member",
    url: "/venues/sample",
    anim: 1500,
  },
  {
    id: "organisers",
    name: "Organiser approvals (staff)",
    group: "Staff",
    who: "member",
    url: "/moderation/organisers/sample",
    anim: 1500,
  },
  {
    id: "mixers-admin",
    name: "Mixers (staff): classes and prices",
    group: "Staff",
    who: "member",
    url: "/moderation/mixers/sample",
    anim: 1500,
    prepare: async (page) => {
      await page
        .getByRole("button", {
          name: app.moderation.mixers.edit.replace("{mixer}", "December Mixer"),
        })
        .click();
      await page.getByRole("dialog").first().waitFor();
    },
  },
  {
    id: "door",
    name: "The door (staff)",
    group: "Staff",
    who: "member",
    url: "/moderation/mixers/door-sample",
    anim: 1500,
  },
  {
    id: "area-abuja",
    name: "Choosing Abuja in onboarding",
    group: "Cities",
    who: "member",
    url: "/design/area?city=abuja",
    anim: 1800,
  },
  {
    id: "waiting",
    name: "Waiting for Abuja to open",
    group: "Cities",
    who: "member",
    url: "/discover/sample?waiting=abuja",
    anim: 1800,
  },
  {
    id: "cities-admin",
    name: "Open a city (staff)",
    group: "Staff",
    who: "member",
    url: "/moderation/cities/sample",
    anim: 1500,
  },
  {
    id: "moves-admin",
    name: "City moves (staff)",
    group: "Staff",
    who: "member",
    url: "/moderation/moves/sample",
    anim: 1500,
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
