import { describe, expect, test } from "vitest";
import {
  checkoutError,
  loadOptional,
  normalisePromo,
  salesOpen,
  toMyEventTicket,
  toOption,
} from "@/lib/events/buy";

describe("normalisePromo", () => {
  test("empty means no code", () => {
    expect(normalisePromo("")).toBe("");
    expect(normalisePromo("   ")).toBe("");
  });
  test("trims and upper-cases a code", () => {
    expect(normalisePromo(" lagos20 ")).toBe("LAGOS20");
  });
  test("anything that can't be a code is refused before the database", () => {
    expect(normalisePromo("ab")).toBeNull();
    expect(normalisePromo("LAGOS-20")).toBeNull();
    expect(normalisePromo("A".repeat(17))).toBeNull();
  });
});

describe("checkoutError", () => {
  test.each([
    ["P0003", "that code doesn't work", "promo"],
    ["P0002", "full", "soldOut"],
    ["P0002", "not on sale", "notOnSale"],
    ["P0002", "no such ticket", "notOnSale"],
    ["P0001", "your own event", "own"],
    ["P0001", "you already have a ticket", "alreadyHave"],
    ["42501", "can't buy tickets", "cantBuy"],
    ["XX000", "boom", "failed"],
    [undefined, "", "failed"],
  ])("%s %s → %s", (code, message, want) => {
    expect(checkoutError(code, message)).toBe(want);
  });
});

describe("salesOpen", () => {
  test("open until the event starts, closed from then on", () => {
    const start = "2027-01-10T19:00:00.000Z";
    expect(salesOpen(start, "2027-01-10T18:59:59.000Z")).toBe(true);
    expect(salesOpen(start, start)).toBe(false);
    expect(salesOpen(start, "2027-01-10T20:00:00.000Z")).toBe(false);
  });
});

describe("loadOptional", () => {
  test("a database without organiser tickets yet answers null (the page behaves as before)", async () => {
    for (const code of ["PGRST202", "42883"])
      expect(await loadOptional(async () => ({ data: null, error: { code } }), toOption)).toBe(
        null,
      );
  });
  test("any other error is thrown, never taken as 'no tickets'", async () => {
    await expect(
      loadOptional(async () => ({ data: null, error: { code: "XX000" } }), toOption),
    ).rejects.toThrow("XX000");
  });
  test("rows are mapped", async () => {
    const rows = await loadOptional(
      async () => ({
        data: [
          {
            type_id: "t1",
            name: "Standard",
            price_kobo: 400000,
            regular_price_kobo: 500000,
            early_until: "2027-01-09T00:00:00Z",
            amount_kobo: 406092,
            perks: null,
            places_left: 3,
            mine: false,
          },
        ],
        error: null,
      }),
      toOption,
    );
    expect(rows).toEqual([
      {
        id: "t1",
        name: "Standard",
        priceKobo: 400000,
        regularPriceKobo: 500000,
        earlyUntil: "2027-01-09T00:00:00Z",
        amountKobo: 406092,
        perks: null,
        placesLeft: 3,
        mine: false,
      },
    ]);
  });
});

test("toMyEventTicket maps my_event_tickets", () => {
  expect(
    toMyEventTicket({
      ticket_id: "k",
      event_id: "e",
      event_name: "Night",
      venue: "V",
      area_name: "Ikoyi",
      starts_at: "s",
      ends_at: "x",
      event_status: "live",
      organisation: "Org",
      type_name: "Standard",
      perks: "Drink",
      status: "paid",
      held_until: null,
      qr_token: "q",
      scanned_at: null,
      change_refund_until: null,
    }),
  ).toEqual({
    id: "k",
    eventId: "e",
    eventName: "Night",
    venue: "V",
    area: "Ikoyi",
    startsAt: "s",
    endsAt: "x",
    eventStatus: "live",
    organisation: "Org",
    typeName: "Standard",
    perks: "Drink",
    status: "paid",
    heldUntil: null,
    qrToken: "q",
    scannedAt: null,
    changeRefundUntil: null,
  });
});
