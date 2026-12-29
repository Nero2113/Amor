export type EventCard = {
  id: string;
  name: string;
  venue: string;
  area: string;
  startsAt: string;
  endsAt: string;
  link: string;
  description: string | null;
  organiser: string;
  canCheckIn: boolean;
  category: string;
  priceNaira: number | null;
  dressCode: string | null;
  ageMin: number | null;
  ageMax: number | null;
  capacity: number | null;
  /** Only once staff have approved them: 1-hour links. */
  posterUrl: string | null;
  trailerUrl: string | null;
  /** Tickets are sold on Amor (its link is What's on): "Get tickets" opens the event's own page. */
  onAmor?: boolean;
};
export type OrganiserPageData = {
  slug: string;
  organisation: string;
  /** It's my own page: nothing to follow. */
  mine: boolean;
  following: boolean;
  /** Only from 10. */
  followers: number | null;
  upcoming: EventCard[];
  past: { name: string; startsAt: string }[];
};
export type CheckInResult = { result: "ok" | "wrong" | "own" | "paused"; name?: string };
export type EventsActions = { checkIn: (code: string) => Promise<CheckInResult> };

/** A ticket type as a member sees it (event_ticket_options): the price now, and what they'd pay with the fee. */
export type TicketOption = {
  id: string;
  name: string;
  priceKobo: number;
  regularPriceKobo: number;
  /** Set while the early-bird price applies. */
  earlyUntil: string | null;
  amountKobo: number;
  perks: string | null;
  placesLeft: number;
  /** I hold it (paying) or have bought it. */
  mine: boolean;
};
/** One of my organiser-event tickets (my_event_tickets). The QR only once paid. */
export type MyEventTicket = {
  id: string;
  eventId: string;
  eventName: string;
  venue: string;
  area: string;
  startsAt: string;
  endsAt: string;
  eventStatus: "live" | "cancelled";
  organisation: string | null;
  typeName: string;
  perks: string | null;
  status: "held" | "paid" | "removed" | "refunded";
  heldUntil: string | null;
  qrToken: string | null;
  scannedAt: string | null;
  changeRefundUntil: string | null;
};
/** A started checkout: the order to show before Paystack's page. */
export type EventOrder = {
  reference: string;
  url: string;
  priceKobo: number;
  feeKobo: number;
  amountKobo: number;
  promo: string | null;
};
export type EventBuyActions = {
  checkout: (
    typeId: string,
    promo: string,
  ) => Promise<{ order?: EventOrder; error?: string; promoError?: true; soldOut?: true }>;
  release: (reference: string) => Promise<void>;
  ticket: (eventId: string) => Promise<MyEventTicket | null>;
  payment: (reference: string) => Promise<string | null>;
  changeRefund: (ticketId: string) => Promise<{ error?: string }>;
};
