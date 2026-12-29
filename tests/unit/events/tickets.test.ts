import { describe, expect, test } from "vitest";
import {
  blankPromo,
  blankType,
  currentPrice,
  linkOnMode,
  loadTickets,
  lowestNaira,
  organiserShare,
  promoRows,
  promosPayload,
  saveEventTickets,
  shownLink,
  ticketError,
  ticketPlan,
  ticketStatus,
  typeRows,
  typesPayload,
} from "@/lib/events/tickets";

const START = "2027-01-10T19:00:00.000Z";
const type = (over = {}) => ({
  ...blankType("a"),
  name: "Standard",
  price: "5000",
  places: "100",
  ...over,
});
const promo = (over = {}) => ({ ...blankPromo("p"), code: "LAGOS20", percent: "20", ...over });

describe("organiserShare", () => {
  test("Amor keeps 10% and the organiser gets the rest", () => {
    expect(organiserShare(1_000_000)).toEqual({ amorKobo: 100_000, organiserKobo: 900_000 });
  });
  test("Amor's 10% is rounded to the naira, as the database does", () => {
    expect(organiserShare(123_450)).toEqual({ amorKobo: 12_300, organiserKobo: 111_150 });
    expect(organiserShare(50_500).amorKobo).toBe(5_100);
  });
});

describe("currentPrice", () => {
  const t = { priceKobo: 500_000, earlyPriceKobo: 400_000, earlyUntil: "2027-01-01T00:00:00Z" };
  test("early-bird until early_until, then the price", () => {
    expect(currentPrice(t, "2026-12-31T23:59:59Z")).toBe(400_000);
    expect(currentPrice(t, "2027-01-01T00:00:00Z")).toBe(500_000);
  });
  test("no early-bird", () => {
    expect(currentPrice({ priceKobo: 500_000 }, "2026-12-31T00:00:00Z")).toBe(500_000);
  });
});

describe("typesPayload", () => {
  test("turns rows into what save_ticket_types expects (naira to kobo, Lagos time)", () => {
    expect(
      typesPayload(
        [type({ earlyPrice: "4000", earlyUntil: "2027-01-05T12:00", perks: " A drink " })],
        START,
      ),
    ).toEqual([
      {
        name: "Standard",
        price_kobo: 500_000,
        early_price_kobo: 400_000,
        early_until: "2027-01-05T11:00:00.000Z",
        places: 100,
        perks: "A drink",
      },
    ]);
    expect(typesPayload([type({ id: "x" })], START)![0]).toMatchObject({
      id: "x",
      early_price_kobo: null,
      early_until: null,
      perks: null,
    });
  });
  test.each([
    ["no types", []],
    ["more than 5", Array.from({ length: 6 }, () => type())],
    ["no name", [type({ name: " " })]],
    ["under ₦500", [type({ price: "499" })]],
    ["over ₦1,000,000", [type({ price: "1000001" })]],
    ["no places", [type({ places: "0" })]],
    ["early price without a time", [type({ earlyPrice: "4000" })]],
    ["early time without a price", [type({ earlyUntil: "2027-01-05T12:00" })]],
    ["early price not lower", [type({ earlyPrice: "5000", earlyUntil: "2027-01-05T12:00" })]],
    ["early-bird after the start", [type({ earlyPrice: "4000", earlyUntil: "2027-01-11T12:00" })]],
  ])("refuses %s", (_, rows) => {
    expect(typesPayload(rows, START)).toBeNull();
  });
});

describe("promosPayload", () => {
  test("upper-cases codes and leaves the limits empty when not given", () => {
    expect(promosPayload([promo({ code: "lagos20" })])).toEqual([
      { code: "LAGOS20", percent_off: 20, max_uses: null, ends_at: null },
    ]);
  });
  test("a code removed and typed again keeps its row", () => {
    expect(promosPayload([promo()], [{ id: "x", code: "LAGOS20" }])![0]).toMatchObject({ id: "x" });
  });
  test.each([
    ["short code", [promo({ code: "ABC" })]],
    ["odd characters", [promo({ code: "LAGOS-20" })]],
    ["under 5%", [promo({ percent: "4" })]],
    ["over 90%", [promo({ percent: "91" })]],
    ["zero uses", [promo({ maxUses: "0" })]],
    ["the same code twice", [promo(), promo({ code: "lagos20" })]],
    ["more than 20", Array.from({ length: 21 }, (_, i) => promo({ code: `CODE${i}` }))],
  ])("refuses %s", (_, rows) => {
    expect(promosPayload(rows)).toBeNull();
  });
});

test("saved types and codes come back into the editor", () => {
  const saved = {
    id: "t1",
    name: "VIP",
    price_kobo: 1_500_000,
    early_price_kobo: 1_200_000,
    early_until: "2027-01-05T11:00:00+00:00",
    places: 20,
    perks: null,
    sold: 3,
  };
  expect(typeRows([saved])[0]).toMatchObject({
    id: "t1",
    price: "15000",
    earlyPrice: "12000",
    earlyUntil: "2027-01-05T12:00",
    places: "20",
    perks: "",
    sold: 3,
  });
  expect(
    promoRows([
      { id: "p1", code: "LAGOS20", percent_off: 20, max_uses: null, ends_at: null, uses: 2 },
    ])[0],
  ).toMatchObject({ id: "p1", percent: "20", maxUses: "", endsAt: "", uses: 2 });
});

test("the event shows its cheapest regular price", () => {
  expect(lowestNaira([type({ price: "15000" }), type()])).toBe(5000);
});

test("database refusals become friendly copy keys", () => {
  expect(ticketError("P0001", "set up payouts first")).toBe("needPayouts");
  expect(ticketError("P0001", "a sold ticket type's price can't change")).toBe("priceLocked");
  expect(ticketError("P0001", "a ticket type with sales can't be removed")).toBe("soldType");
  expect(ticketError("P0001", "places can't be fewer than tickets sold or held")).toBe("places");
  expect(ticketError("P0002", "not on sale")).toBe("closed");
  expect(ticketError("P0002", "no such ticket type")).toBe("gone");
  expect(ticketError("P0002", "no such code")).toBe("gone");
  expect(ticketError("23514", "check the ticket types")).toBe("check");
  expect(ticketError("42501", "not your event")).toBe("failed");
});

const missing = { code: "PGRST202" };
const probeOk = { code: "42501" };

describe("ticketStatus", () => {
  test("off only when a function is missing", () => {
    expect(ticketStatus({ error: null, saved: true }, missing)).toBe("off");
    expect(ticketStatus({ error: { code: "42883" }, saved: false }, probeOk)).toBe("off");
  });
  test("payouts saved or not", () => {
    expect(ticketStatus({ error: null, saved: true }, probeOk)).toBe("ready");
    expect(ticketStatus({ error: null, saved: false }, probeOk)).toBe("no-payouts");
  });
  test("any other error is an error, not off", () => {
    expect(ticketStatus({ error: { code: "57014" }, saved: false }, probeOk)).toBe("error");
    expect(ticketStatus({ error: null, saved: true }, { code: "" })).toBe("error");
  });
});

describe("loadTickets", () => {
  const setup = { types: [], promos: [] };
  const api = (status: "ready" | "off" | "error", result: typeof setup | null = setup) => ({
    status: async () => status,
    setup: async () => result,
  });
  test("loads an edited event's tickets", async () => {
    expect(await loadTickets(api("ready"), "e")).toEqual({
      status: "ready",
      setup,
      failed: false,
    });
  });
  test("a failed load is a failure, not 'no tickets'", async () => {
    expect((await loadTickets(api("ready", null), "e")).failed).toBe(true);
    expect((await loadTickets(api("error"), "e")).failed).toBe(true);
    const thrown = { ...api("ready"), setup: () => Promise.reject(new Error("offline")) };
    expect((await loadTickets(thrown, "e")).failed).toBe(true);
  });
  test("off, and a new event, need no tickets loaded", async () => {
    expect((await loadTickets(api("off"), "e")).failed).toBe(false);
    expect((await loadTickets(api("ready", null))).failed).toBe(false);
  });
});

describe("ticketPlan", () => {
  const types = typesPayload([type()], START)!;
  test("selling sets them", () => {
    expect(ticketPlan(true, false, types, [])).toEqual({ sell: true, types, promos: [] });
  });
  test("not selling clears whatever was saved or attempted", () => {
    expect(ticketPlan(false, true, types, [])).toEqual({ sell: false, types: [], promos: [] });
    expect(ticketPlan(false, false, types, [])).toBeUndefined();
  });
});

describe("saveEventTickets", () => {
  const plan = { sell: true, types: [], promos: [] };
  const ok = async () => ({});
  const no = async () => ({ error: "No." });
  test("says which part didn't save", async () => {
    expect(await saveEventTickets({ saveTypes: ok, savePromos: ok }, "e", plan)).toEqual({});
    expect(await saveEventTickets({ saveTypes: no, savePromos: ok }, "e", plan)).toEqual({
      error: "No.",
      part: "types",
    });
    expect(await saveEventTickets({ saveTypes: ok, savePromos: no }, "e", plan)).toEqual({
      error: "No.",
      part: "promos",
    });
  });
  test("a dropped connection is a failure of that part", async () => {
    const drop = () => Promise.reject(new Error("offline"));
    expect(await saveEventTickets({ saveTypes: ok, savePromos: drop }, "e", plan)).toMatchObject({
      part: "promos",
    });
  });
});

describe("the event's link", () => {
  const ours = "https://app.example/events";
  test("only our own What's on link is hidden, so switching away from selling shows it empty", () => {
    expect(shownLink(ours, ours)).toBe("");
    expect(shownLink("https://mine.example", ours)).toBe("https://mine.example");
    expect(shownLink(`${ours}/mine`, ours)).toBe(`${ours}/mine`);
  });
  test("typing https:// keeps it", () => {
    expect(shownLink("https://", ours)).toBe("https://");
  });
  test("choosing to sell empties the untouched https://, and nothing else", () => {
    expect(linkOnMode("https://", true)).toBe("");
    expect(linkOnMode("https://mine.example", true)).toBe("https://mine.example");
    expect(linkOnMode("https://", false)).toBe("https://");
    expect(linkOnMode("", false)).toBe("");
  });
});
