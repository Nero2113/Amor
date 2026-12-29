import { createHmac } from "node:crypto";
import { FAKE_PAYSTACK } from "./jobs";

/**
 * Test-only access to Supabase's admin API (the local stack in CI, or this machine's local
 * auth server). Never used by the app. In CI the key comes from `supabase status`.
 */
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

function localServiceKey() {
  // Local development secret only (the Supabase CLI's documented default), never a real key.
  const secret =
    process.env.SUPABASE_JWT_SECRET ?? "super-secret-jwt-token-with-at-least-32-characters-long";
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role: "service_role", iss: "supabase-demo", exp: 1983812996 })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || localServiceKey();
const headers = () => ({
  apikey: key(),
  authorization: `Bearer ${key()}`,
  "content-type": "application/json",
});

async function userIdFor(email: string) {
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`admin list users: ${res.status} ${await res.text()}`);
  const { users } = (await res.json()) as { users: { id: string; email: string }[] };
  const u = users.find((x) => x.email === email);
  if (!u) throw new Error(`no user ${email}`);
  return u.id;
}

/** Marks a test member as having finished onboarding (what the database does on "Start meeting people"). */
export async function markOnboarded(email: string) {
  const id = await userIdFor(email);
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users/${id}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({ app_metadata: { onboarded: true } }),
  });
  if (!res.ok) throw new Error(`admin update user: ${res.status} ${await res.text()}`);
}

/** A member who agreed to an older Privacy policy and Terms (sensitive-data consent already given). */
export async function agreedToOldPolicy(id: string) {
  await rest("consents", {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=minimal",
    body: JSON.stringify({
      user_id: id,
      terms_version: "2026-11-draft",
      privacy_version: "2026-12-24",
      sensitive_at: new Date().toISOString(),
    }),
  });
}

/** Is the Supabase data API (PostgREST) running? It is in CI; this sandbox has only auth. */
export async function hasDataApi() {
  try {
    const res = await fetch(`${SUPABASE}/rest/v1/`, { headers: { apikey: key() } });
    return res.status !== 404;
  } catch {
    return false;
  }
}

async function rest(path: string, init: RequestInit & { prefer?: string } = {}) {
  const res = await fetch(`${SUPABASE}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers(), prefer: init.prefer ?? "return=minimal", ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`rest ${path}: ${res.status} ${await res.text()}`);
  return res;
}

/**
 * Gives a signed-up test member a finished, active profile (what onboarding produces), so they
 * can see other people. Test-only: made with the admin key, never by the app.
 */
export type MemberOptions = {
  firstName?: string;
  verified?: boolean;
  gender?: "woman" | "man";
  interestedIn?: readonly ("men" | "women")[];
  /** A neighbourhood name in `city`, e.g. "Yaba". */
  area?: string;
  /** Lagos unless said otherwise. */
  city?: "lagos" | "abuja" | "port-harcourt";
};
async function areaId(name: string, city = "lagos") {
  const res = await rest(`areas?select=id&city_id=eq.${city}&name=eq.${encodeURIComponent(name)}`, {
    method: "GET",
  });
  const [row] = (await res.json()) as { id: number }[];
  if (!row) throw new Error(`no ${city} area called ${name}`);
  return row.id;
}

/** Test-only: put a city back to closed (as before an admin opened it), so a test can open it again. */
export async function closeCity(city: "abuja" | "port-harcourt") {
  await rest(`city_open_pushes?city_id=eq.${city}`, { method: "DELETE" });
  await rest(`city_launches?city_id=eq.${city}`, { method: "DELETE" });
  await rest(`cities?id=eq.${city}`, { method: "PATCH", body: JSON.stringify({ active: false }) });
}

export async function activateProfile(
  email: string,
  {
    firstName = "Temi",
    verified = false,
    gender = "woman",
    interestedIn = ["men"],
    area,
    city = "lagos",
  }: MemberOptions = {},
) {
  const id = await userIdFor(email);
  await rest("profiles", {
    method: "POST",
    body: JSON.stringify({
      id,
      first_name: firstName,
      dob: "1998-04-12",
      gender,
      interested_in: interestedIn,
      city_id: city,
      area_id: area ? await areaId(area, city) : null,
      status: "active",
      onboarding_step: "review",
      verification_status: verified ? "verified" : "unverified",
    }),
  });
  await rest("prompt_answers", {
    method: "POST",
    body: JSON.stringify(
      [1, 2, 3].map((n) => ({
        user_id: id,
        position: n,
        prompt_id: n,
        answer: `${firstName}'s answer ${n}.`,
      })),
    ),
  });
  await rest("profile_tastes", {
    method: "POST",
    body: JSON.stringify(
      ["jollof", "suya", "beach-days"].map((taste_id) => ({ user_id: id, taste_id, kind: "love" })),
    ),
  });
  // Neutral values answers (religious but flexible, maybe kids, open to moving, flexible, involved).
  await rest("values_answers", {
    method: "POST",
    body: JSON.stringify(
      ["C", "B", "B", "C", "B"].map((answer, i) => ({ user_id: id, question_id: i + 1, answer })),
    ),
  });
  // Test-only: today's Top Picks are already chosen and empty (a row pointing at themselves,
  // which never shows), so deck tests see everyone in the deck rather than on the board.
  await rest("top_picks", {
    method: "POST",
    prefer: "resolution=ignore-duplicates",
    body: JSON.stringify({ viewer: id, day: lagosToday(), target: id, position: 0 }),
  });
  return id;
}

/** Another member who exists only in the database (they never open the app in the test). */
export async function createMember(
  opts: MemberOptions & { firstName: string; status?: "active" | "onboarding" | "paused" },
) {
  const email = `${opts.firstName.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`;
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`admin create user: ${res.status} ${await res.text()}`);
  const id = await activateProfile(email, opts);
  if (opts.status && opts.status !== "active")
    await rest(`profiles?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: opts.status }),
    });
  return id;
}

/** The verification switch (app_settings.require_verification). */
export async function setRequireVerification(on: boolean) {
  await rest("app_settings?id=eq.true", {
    method: "PATCH",
    body: JSON.stringify({ require_verification: on }),
  });
}

/** Test-only: move a member's deletion request back in time (as if they asked `days` ago). */
export async function backdateDeletion(id: string, days: number) {
  await rest(`profiles?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      deletion_requested_at: new Date(Date.now() - days * 86_400_000).toISOString(),
    }),
  });
}

/** Does this login still exist? */
export async function userExists(id: string) {
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users/${id}`, { headers: headers() });
  return res.ok;
}

/** Put a small test file in a member's photo folder (as the app would), and list it back. */
export async function putTestPhoto(id: string, bytes: Buffer) {
  const res = await fetch(`${SUPABASE}/storage/v1/object/photos/${id}/test.webp`, {
    method: "POST",
    headers: { apikey: key(), authorization: `Bearer ${key()}`, "content-type": "image/webp" },
    body: new Uint8Array(bytes),
  });
  if (!res.ok) throw new Error(`storage upload: ${res.status} ${await res.text()}`);
}
export async function photoFiles(id: string): Promise<string[]> {
  const res = await fetch(`${SUPABASE}/storage/v1/object/list/photos`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ prefix: id, limit: 100 }),
  });
  if (!res.ok) throw new Error(`storage list: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { name: string }[]).map((f) => f.name);
}

/** Today in Lagos (the day the like limit counts), as YYYY-MM-DD. */
const lagosToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/** Test-only: pretend a member has already used `likes` of today's likes. */
export async function useLikes(id: string, likes: number) {
  await rest("daily_usage", {
    method: "POST",
    prefer: "resolution=merge-duplicates",
    body: JSON.stringify({ user_id: id, day: lagosToday(), likes }),
  });
}

/** Test-only: set a member's deck age range. */
export async function setAgeRange(id: string, ageMin: number, ageMax: number) {
  await rest("discovery_prefs", {
    method: "POST",
    prefer: "resolution=merge-duplicates",
    body: JSON.stringify({ user_id: id, age_min: ageMin, age_max: ageMax }),
  });
}

/** Test-only: a member's current likes and passes (as the database has them). */
export async function swipesFrom(
  id: string,
): Promise<{ to_id: string; kind: string; note: string | null }[]> {
  const res = await rest(`swipes?select=to_id,kind,note&from_id=eq.${id}&rewound_at=is.null`, {
    method: "GET",
  });
  return res.json();
}

/** A match between two members (as if both liked each other), made `hoursAgo` hours ago. */
export async function makeMatch(a: string, b: string, hoursAgo = 0) {
  const [userA, userB] = a < b ? [a, b] : [b, a];
  const res = await rest("matches", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({
      user_a: userA,
      user_b: userB,
      created_at: new Date(Date.now() - hoursAgo * 3600_000).toISOString(),
      seen_by_a: true,
      seen_by_b: true,
    }),
  });
  const [row] = (await res.json()) as { id: string }[];
  return row!.id;
}

/** What the app sent (or would have sent) a member by push, newest first. */
export async function pushLogFor(id: string): Promise<{ kind: string }[]> {
  const res = await rest(`push_log?user_id=eq.${id}&select=kind&order=sent_at.desc`, {
    prefer: "return=representation",
  });
  return (await res.json()) as { kind: string }[];
}

/** Make a signed-up account a moderator (what scripts/add-staff.mjs does). */
export async function makeStaff(email: string, role: "moderator" | "admin" = "moderator") {
  const id = await userIdFor(email);
  await rest("staff", { method: "POST", body: JSON.stringify({ user_id: id, role }) });
  return id;
}

/** Put an email on the banned list (as a ban of an erased account leaves it). */
export async function banEmail(email: string) {
  await rest("banned_emails", {
    method: "POST",
    body: JSON.stringify({ email: email.toLowerCase(), reason: "test" }),
  });
}

/** Test-only: a date spot (never a real place in tests). */
export async function makeSpot(name: string, area: string, kind = "cafe") {
  const res = await rest("spots", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({
      name,
      kind,
      area_id: await areaId(area),
      lat: 6.47,
      lng: 3.6,
      source: "admin",
    }),
  });
  const [row] = (await res.json()) as { id: string }[];
  return row!.id;
}

/** Test-only: an approved event organiser (what the owner's approval produces). */
export async function makeOrganiser(email: string, organisation = "Test Events") {
  return makeOrganiserOf(await userIdFor(email), organisation);
}

/** Test-only: an approved organiser, by user id. */
export async function makeOrganiserOf(id: string, organisation = "Test Events") {
  await rest("organisers", {
    method: "POST",
    body: JSON.stringify({
      user_id: id,
      name: "Test Organiser",
      organisation,
      phone: "+234 800 000 0000",
      link: "https://example.com/events",
      status: "approved",
      decided_at: new Date().toISOString(),
    }),
  });
  return id;
}

/** Test-only: payouts set up for an organiser (the fake bank; no Paystack). */
export async function setUpPayouts(organiser: string) {
  await rest("rpc/save_payout_recipient", {
    method: "POST",
    body: JSON.stringify({
      p_user: organiser,
      p_recipient: "RCP_test",
      p_bank: "Test Bank",
      p_name: "TEST ORGANISER",
      p_last4: "6789",
    }),
  });
}

/** Test-only: put an account on an organiser's team (as add_team_member would). */
export async function addToTeam(organiser: string, email: string, role: "door" | "cohost") {
  await rest("organiser_team", {
    method: "POST",
    body: JSON.stringify({ organiser, member: await userIdFor(email), role }),
  });
}

/** Test-only: move an event's times (for example to make it end), as time passing would. */
export async function setEventTimes(id: string, startsAt: Date, endsAt: Date) {
  await rest(`events?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({ starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() }),
  });
}

/** Test-only: the event an organiser made, by name. */
export async function eventByName(name: string): Promise<{ id: string; code: string }> {
  const res = await rest(`events?select=id,code&name=eq.${encodeURIComponent(name)}`, {
    method: "GET",
  });
  const [row] = (await res.json()) as { id: string; code: string }[];
  if (!row) throw new Error(`no event ${name}`);
  return row;
}

/** Test-only: an Amor mixer starting in 3 days at a made-up venue, with Standard and VIP classes. */
export async function makeMixer(name: string, vipWomen = 1) {
  const starts = new Date(Date.now() + 3 * 86400000);
  const res = await rest("mixers", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({
      name,
      venue: "Test Garden Room",
      area_id: await areaId("Ikoyi"),
      starts_at: starts.toISOString(),
      ends_at: new Date(starts.getTime() + 5 * 3600000).toISOString(),
      // On sale to everyone at once (Amor Plus early access has its own tests).
      general_sale_at: new Date().toISOString(),
    }),
  });
  const [mixer] = (await res.json()) as { id: string }[];
  // The data API needs every row in one insert to list the same fields.
  const row = (c: Record<string, unknown>) => ({
    mixer_id: mixer!.id,
    places: null,
    places_men: null,
    places_women: null,
    vip_see: false,
    vip_sit: false,
    ...c,
  });
  await rest("mixer_classes", {
    method: "POST",
    body: JSON.stringify([
      row({
        name: "Standard",
        price_kobo: 1000000,
        places: 5,
        perks: ["Entry and name tag"],
        position: 1,
      }),
      row({
        name: "VIP",
        price_kobo: 2500000,
        places_men: 1,
        places_women: vipWomen,
        perks: ["Reserved seating"],
        vip_see: true,
        vip_sit: true,
        position: 2,
      }),
    ]),
  });
  return mixer!.id;
}

/** Test-only: `fromId` likes `toId` (as a swipe in the deck would). */
export async function makeLike(fromId: string, toId: string) {
  await rest("swipes", {
    method: "POST",
    body: JSON.stringify({ from_id: fromId, to_id: toId, kind: "like" }),
  });
}

/** Give a member Amor Plus for 30 days (no card, no renewal), as a paid month would. */
export async function givePlus(id: string) {
  await rest("plus_memberships", {
    method: "POST",
    body: JSON.stringify({
      user_id: id,
      ends_at: new Date(Date.now() + 30 * 86400000).toISOString(),
    }),
  });
}

/** The sign-up source tag saved for a member (test-only read with the admin key). */
export async function signupSourceOf(email: string): Promise<string | null> {
  const id = await userIdFor(email);
  const res = await rest(`signup_sources?user_id=eq.${id}&select=source`, {
    method: "GET",
    prefer: "return=representation",
  });
  const rows = (await res.json()) as { source: string }[];
  return rows[0]?.source ?? null;
}

/** Test-only: a date between a and b that was set and ended `hoursAgo` hours ago (for "Home safe?"). */
export async function makePastDate(
  matchId: string,
  proposer: string,
  spotId: string,
  hoursAgo = 2,
) {
  const ends = new Date(Date.now() - hoursAgo * 3600_000);
  const starts = new Date(ends.getTime() - 2 * 3600_000);
  const res = await rest("date_plans", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({
      match_id: matchId,
      proposer,
      spot_id: spotId,
      status: "set",
      chosen: 1,
      decided_at: new Date(starts.getTime() - 24 * 3600_000).toISOString(),
      ends_at: ends.toISOString(),
    }),
  });
  const [row] = (await res.json()) as { id: string }[];
  await rest("date_plan_times", {
    method: "POST",
    body: JSON.stringify({
      plan_id: row!.id,
      position: 1,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
    }),
  });
  return row!.id;
}

/** Test-only: what a member answered to "Home safe?" for a date. */
export async function checkinOf(planId: string, userId: string): Promise<string | null> {
  const res = await rest(`date_checkins?plan_id=eq.${planId}&user_id=eq.${userId}&select=answer`);
  const rows = (await res.json()) as { answer: string }[];
  return rows[0]?.answer ?? null;
}

/** Test-only: give an organiser payouts, as the bank account form would (a transfer recipient; one whose code
 *  contains "fail" makes the stand-in Paystack fail its transfers). */
export async function savePayouts(userId: string, recipient = `RCP_test_${userId.slice(0, 8)}`) {
  await rest("rpc/save_payout_recipient", {
    method: "POST",
    body: JSON.stringify({
      p_user: userId,
      p_recipient: recipient,
      p_bank: "Test Bank",
      p_name: "TEST ACCOUNT",
      p_last4: "6789",
    }),
  });
}

/** Test-only: payouts set up the old way, before organisers were paid after the event (a split subaccount only). */
export async function saveOldPayouts(userId: string) {
  await rest("rpc/save_payouts", {
    method: "POST",
    body: JSON.stringify({
      p_user: userId,
      p_subaccount: `ACCT_test_${userId.slice(0, 8)}`,
      p_bank: "Test Bank",
      p_name: "TEST ACCOUNT",
      p_last4: "6789",
    }),
  });
}

/** Test-only: an event's payout to its organiser (null before the release). */
export async function payoutOf(eventId: string) {
  const res = await rest(
    `event_payouts?event_id=eq.${eventId}&select=reference,amount_kobo,status,attempts,recipient`,
    {},
  );
  const [row] = (await res.json()) as {
    reference: string;
    amount_kobo: number;
    status: string;
    attempts: number;
    recipient: string;
  }[];
  return row ?? null;
}

/** Test-only: a payout has had all its tries (as after 3 failed transfers). */
export async function exhaustPayout(eventId: string) {
  await rest(`event_payouts?event_id=eq.${eventId}`, {
    method: "PATCH",
    body: JSON.stringify({ attempts: 3, status: "failed" }),
  });
}

/** Test-only: what the app asked (stand-in) Paystack to transfer for a payout. */
export async function fakePaystackTransfer(reference: string) {
  const res = await fetch(`${FAKE_PAYSTACK}/test/transfers/${reference}`);
  if (!res.ok) return null;
  return (await res.json()) as {
    amount: number;
    recipient: string;
    source: string;
    reason: string;
    status: string;
    posts: number;
  };
}

/** Test-only: the ticket types and promo codes saved for an event (by name). */
export async function ticketSetupOf(name: string) {
  const { id } = await eventByName(name);
  const rows = async <T>(path: string) => (await (await rest(path, {})).json()) as T[];
  return {
    types: await rows<{
      id: string;
      name: string;
      price_kobo: number;
      early_price_kobo: number | null;
      places: number;
    }>(
      `event_ticket_types?event_id=eq.${id}&archived=is.false&order=position` +
        "&select=id,name,price_kobo,early_price_kobo,places",
    ),
    promos: await rows<{ code: string; percent_off: number }>(
      `event_promos?event_id=eq.${id}&order=code&select=code,percent_off`,
    ),
  };
}

/**
 * Test-only: an approved organiser's event in Ikoyi, starting in 2 days and sold on Amor (its link is What's on):
 * Standard (₦5,000, 100 places), VIP (₦15,000, 1 place) and the promo code LAGOS20 (20% off).
 */
export async function makeTicketedEvent(organiserId: string, name: string) {
  const starts = new Date(Date.now() + 2 * 86400000);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * 32)]).join("");
  const res = await rest("events", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({
      organiser: organiserId,
      name,
      venue: "Test Venue",
      area_id: await areaId("Ikoyi"),
      starts_at: starts.toISOString(),
      ends_at: new Date(starts.getTime() + 4 * 3600000).toISOString(),
      link: "https://app.localhost:3000/events",
      code,
      price_naira: 5000,
    }),
  });
  const [event] = (await res.json()) as { id: string }[];
  const types = await rest("event_ticket_types", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify([
      {
        event_id: event!.id,
        name: "Standard",
        price_kobo: 500_000,
        places: 100,
        perks: "Entry and a welcome drink",
        position: 0,
      },
      {
        event_id: event!.id,
        name: "VIP",
        price_kobo: 1_500_000,
        places: 1,
        perks: null,
        position: 1,
      },
    ]),
  });
  const [standard, vip] = (await types.json()) as { id: string }[];
  await rest("event_promos", {
    method: "POST",
    body: JSON.stringify({ event_id: event!.id, code: "LAGOS20", percent_off: 20 }),
  });
  return { id: event!.id, standard: standard!.id, vip: vip!.id };
}

/** Test-only: someone already bought a ticket type's place (a paid ticket, as apply_payment would leave it). */
export async function ticketSoldTo(eventId: string, typeId: string, userId: string) {
  await rest("event_tickets", {
    method: "POST",
    body: JSON.stringify({
      event_id: eventId,
      type_id: typeId,
      user_id: userId,
      status: "paid",
      paid_at: new Date().toISOString(),
    }),
  });
}

/** Test-only: the organiser cancels their event (the database refunds every paid ticket). */
export async function cancelEvent(id: string) {
  await rest(`events?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "cancelled" }),
  });
}

/** Test-only: what the app sent to (stand-in) Paystack for a payment, and the refunds it asked for. */
export async function fakePaystackRecord(reference: string) {
  const res = await fetch(`${FAKE_PAYSTACK}/test/transactions/${reference}`);
  if (!res.ok) throw new Error(`fake paystack: ${res.status}`);
  return (await res.json()) as {
    amount: number;
    subaccount: string | null;
    transaction_charge: number | null;
    bearer: string | null;
    refunds: { amount: number | null }[];
  };
}

/** Test-only: a Pay for me request's 24 hours run out now (its link token from the member's page). */
export async function expirePayRequest(token: string) {
  const past = new Date(Date.now() - 60_000).toISOString();
  const res = await rest(`pay_requests?token=eq.${token}&select=ticket_id,kind`, {
    method: "PATCH",
    prefer: "return=representation",
    body: JSON.stringify({ expires_at: past }),
  });
  const [r] = (await res.json()) as { ticket_id: string; kind: "event" | "mixer" }[];
  await rest(`${r!.kind === "event" ? "event_tickets" : "tickets"}?id=eq.${r!.ticket_id}`, {
    method: "PATCH",
    body: JSON.stringify({ held_until: past }),
  });
}

/** Test-only: the code inside a member's ticket QR, and whether a check-in was written for them. */
export async function doorTicketOf(eventId: string, userId: string) {
  const who = `event_id=eq.${eventId}&user_id=eq.${userId}`;
  const [ticket] = (await (await rest(`event_tickets?${who}&select=qr_token`, {})).json()) as {
    qr_token: string;
  }[];
  const checkins = (await (await rest(`checkins?${who}&select=at`, {})).json()) as unknown[];
  if (!ticket) throw new Error(`no ticket for ${userId}`);
  return { token: ticket.qr_token, checkedIn: checkins.length === 1 };
}

/** Test-only: a paid ticket with its payment, the organiser's share being 90% (as apply_payment would leave them). */
export async function paidTicketFor(eventId: string, typeId: string, userId: string, kobo: number) {
  const res = await rest("event_tickets", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify({ event_id: eventId, type_id: typeId, user_id: userId, status: "paid" }),
  });
  const [ticket] = (await res.json()) as { id: string }[];
  await rest("payments", {
    method: "POST",
    body: JSON.stringify({
      reference: `t_${ticket!.id}`,
      user_id: userId,
      kind: "event_ticket",
      event_ticket_id: ticket!.id,
      event_id: eventId,
      event_type_id: typeId,
      mixer_name: "Test event",
      class_name: "Ticket",
      price_kobo: kobo,
      fee_kobo: 0,
      amount_kobo: kobo,
      organiser_kobo: (kobo * 9) / 10,
      amor_kobo: kobo / 10,
      status: "paid",
    }),
  });
}

/** Test-only: members checked in to an event (as a code or a door scan would). */
export async function checkInTo(eventId: string, userIds: string[]) {
  await rest("checkins", {
    method: "POST",
    body: JSON.stringify(userIds.map((user_id) => ({ event_id: eventId, user_id }))),
  });
}

/** Test-only: members following an organiser (what follow_organiser records). */
export async function followersOf(organiserId: string, memberIds: string[]) {
  await rest("organiser_follows", {
    method: "POST",
    body: JSON.stringify(memberIds.map((member) => ({ organiser: organiserId, member }))),
  });
}

/** Test-only: the organiser is removed (their page goes). */
export async function removeOrganiser(id: string) {
  await rest(`organisers?user_id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "removed" }),
  });
}
