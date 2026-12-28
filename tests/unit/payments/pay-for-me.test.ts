import { describe, expect, it } from "vitest";
import {
  createError,
  shareMessage,
  startError,
  toChatPayRequest,
  toMyPayRequest,
  toPayView,
  validPayerEmail,
  whatsappHref,
} from "@/lib/payments/pay-for-me-core";

describe("Pay for me: what a refusal from create_pay_request means", () => {
  it.each([
    ["P0003", "that code doesn't work", "promo"],
    ["P0002", "full", "soldOut"],
    ["P0002", "not on sale", "notOnSale"],
    ["P0001", "your own event", "own"],
    ["P0001", "three requests to matches a week", "limit"],
    ["P0001", "on sale to Amor Plus first", "plusFirst"],
    ["P0001", "you already have a ticket", "alreadyHave"],
    ["42501", "only to your matches", "notMatch"],
    ["42501", "can't buy tickets", "cantBuy"],
    ["XX000", "boom", "failed"],
    [undefined, "", "failed"],
  ])("%s %s → %s", (code, message, want) => {
    expect(createError(code, message)).toBe(want);
  });
});

describe("Pay for me: what a refusal on the link page means", () => {
  it.each([
    ["23514", "badEmail"],
    ["P0002", "ended"],
    ["P0004", "slowDown"],
    ["PGRST202", "ended"],
    ["XX000", "failed"],
  ])("%s → %s", (code, want) => {
    expect(startError(code)).toBe(want);
  });
});

describe("Pay for me: sharing", () => {
  it("fills in the share text", () => {
    expect(
      shareMessage("Could you pay for my {ticket} ticket to {event}? {link}", {
        ticket: "VIP",
        event: "Games Night",
        link: "https://app.amor.ng/pay/abc",
      }),
    ).toBe("Could you pay for my VIP ticket to Games Night? https://app.amor.ng/pay/abc");
  });

  it("opens WhatsApp with the text, encoded", () => {
    expect(whatsappHref("Pay for me? https://x.ng/pay/a&b")).toBe(
      "https://wa.me/?text=Pay%20for%20me%3F%20https%3A%2F%2Fx.ng%2Fpay%2Fa%26b",
    );
  });
});

describe("Pay for me: the payer's email", () => {
  it.each(["ada@example.com", " Ada.Obi+tickets@mail.example.ng "])("accepts %s", (e) => {
    expect(validPayerEmail(e)).toBe(true);
  });
  it.each([
    "",
    "ada",
    "ada@",
    "@example.com",
    "ada@example",
    "a b@example.com",
    `${"a".repeat(250)}@x.ng`,
  ])("refuses %j", (e) => {
    expect(validPayerEmail(e)).toBe(false);
  });
});

describe("Pay for me: rows from the database", () => {
  it("maps my open request", () => {
    expect(
      toMyPayRequest({
        id: "r1",
        token: "t".repeat(64),
        kind: "event",
        target_id: "e1",
        type_id: "k1",
        ticket_name: "VIP",
        amount_kobo: 2588000,
        expires_at: "2026-12-29T11:00:00+00:00",
        shared: false,
        asked_name: null,
      }),
    ).toEqual({
      id: "r1",
      token: "t".repeat(64),
      kind: "event",
      targetId: "e1",
      typeId: "k1",
      ticketName: "VIP",
      amountKobo: 2588000,
      expiresAt: "2026-12-29T11:00:00+00:00",
      shared: false,
      askedName: null,
    });
  });

  it("maps a request in a chat", () => {
    expect(
      toChatPayRequest({
        id: "r1",
        token: "tok",
        mine: false,
        first_name: "Ada",
        event_name: "Games Night",
        starts_at: "2027-01-10T18:00:00+00:00",
        venue: "Bature Brewery, Victoria Island",
        ticket_name: "Standard",
        amount_kobo: 1035533,
        status: "open",
        kind: "mixer",
        target_id: "m1",
      }),
    ).toEqual({
      id: "r1",
      token: "tok",
      mine: false,
      firstName: "Ada",
      eventName: "Games Night",
      startsAt: "2027-01-10T18:00:00+00:00",
      venue: "Bature Brewery, Victoria Island",
      ticketName: "Standard",
      amountKobo: 1035533,
      status: "open",
      kind: "mixer",
      targetId: "m1",
    });
  });

  it("maps the link page's view", () => {
    expect(
      toPayView({
        event_name: "Games Night",
        starts_at: "2027-01-10T18:00:00+00:00",
        venue: "Bature Brewery, Victoria Island",
        first_name: "Ada",
        ticket_name: "Standard",
        price_kobo: 1000000,
        fee_kobo: 35533,
        amount_kobo: 1035533,
        status: "expired",
      }),
    ).toEqual({
      eventName: "Games Night",
      startsAt: "2027-01-10T18:00:00+00:00",
      venue: "Bature Brewery, Victoria Island",
      firstName: "Ada",
      ticketName: "Standard",
      priceKobo: 1000000,
      feeKobo: 35533,
      amountKobo: 1035533,
      status: "expired",
    });
  });
});
