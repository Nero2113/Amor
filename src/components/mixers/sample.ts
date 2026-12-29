import type {
  Guest,
  MixerActions,
  MixerClass,
  MixerSummary,
  MyTicket,
  Purchase,
  SitRequest,
} from "@/lib/mixers/types";

/** Made-up mixer data for previews and the prototype (scenery photos only; no real people). */
export function sampleMixer(now: string): MixerSummary {
  const hour = Math.floor(Date.parse(now) / 3600000) * 3600000;
  return {
    id: "sample",
    name: "December Mixer",
    venue: "The Garden Room",
    area: "Ikoyi",
    startsAt: new Date(hour + 11 * 86400000 + 6 * 3600000).toISOString(),
    endsAt: new Date(hour + 11 * 86400000 + 11 * 3600000).toISOString(),
    fromKobo: 1000000,
    shortDescription: "Rooftop drinks, small chops and good music",
    description:
      "Join other Amor members on a rooftop in Ikoyi for an easy evening: welcome drinks, small chops, a DJ and a few light games to get everyone talking.\n\nDress code: smart casual.",
    // Scenery only in previews.
    coverUrl: "/samples/lagoon-wide.jpg",
    photos: [
      { id: "s1", url: "/samples/lagoon-wide.jpg", width: 1600, height: 900 },
      { id: "s2", url: "/samples/palm-tall.jpg", width: 800, height: 1400 },
      { id: "s3", url: "/samples/lagoon-wide.jpg", width: 1600, height: 900 },
    ],
  };
}

export const SAMPLE_CLASSES: MixerClass[] = [
  {
    id: "00000000-0000-4000-8000-000000000c01",
    name: "Standard",
    priceKobo: 1000000,
    amountKobo: 1025381,
    perks: ["Entry and name tag", "Small chops and a welcome drink"],
    vipSee: false,
    vipSit: false,
    state: "available",
    offerUntil: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000c02",
    name: "VIP",
    priceKobo: 2500000,
    amountKobo: 2548224,
    perks: [
      "Reserved seating and early entry",
      "The after-party",
      "See who's coming",
      "Ask to sit with someone",
    ],
    vipSee: true,
    vipSit: true,
    state: "full",
    offerUntil: null,
  },
];

export function sampleTicket(now: string, vip: boolean, changed: boolean): MyTicket {
  const m = sampleMixer(now);
  const c = SAMPLE_CLASSES[vip ? 1 : 0]!;
  return {
    id: "00000000-0000-4000-8000-000000000d01",
    mixerId: m.id,
    mixerName: m.name,
    venue: m.venue,
    area: m.area,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
    mixerStatus: "live",
    className: c.name,
    perks: c.perks,
    vipSee: c.vipSee,
    vipSit: c.vipSit,
    status: "paid",
    heldUntil: null,
    showToVip: false,
    qrToken: "4f2a9c1e-sample-ticket-for-design-previews-only",
    changeRefundUntil: changed ? new Date(Date.parse(now) + 30 * 3600000).toISOString() : null,
  };
}

const guest = (n: number, firstName: string, age: number, photo: string | null): Guest => ({
  id: `00000000-0000-4000-8000-0000000000e${n}`,
  firstName,
  age,
  photoUrl: photo,
  request: "none",
});
export const SAMPLE_GUESTS: Guest[] = [
  guest(1, "Bisi", 26, "/samples/palm-tall.jpg"),
  guest(2, "Bose", 28, "/samples/lagoon-wide.jpg"),
  guest(3, "Bukky", 25, null),
  guest(4, "Bunmi", 29, "/samples/palm-tall.jpg"),
  guest(5, "Chidi", 31, "/samples/lagoon-wide.jpg"),
];
export const SAMPLE_REQUESTS: SitRequest[] = [
  {
    id: "00000000-0000-4000-8000-000000000f01",
    firstName: "Tunde",
    age: 30,
    photoUrl: "/samples/lagoon-wide.jpg",
    status: "pending",
  },
];

export const SAMPLE_PURCHASES: Purchase[] = [
  {
    reference: "amor_3f9c2a7b1d8e4f6a9c0b5d2e7f1a8c3b",
    mixerName: "December Mixer",
    className: "Standard",
    priceKobo: 1000000,
    feeKobo: 25381,
    amountKobo: 1025381,
    status: "paid",
    paidAt: "2026-12-08T11:00:00Z",
    refundedAt: null,
  },
  {
    reference: "amor_8b1e5c9d2a7f4e3b6c0a9d8e1f2b7c4a",
    mixerName: "November Mixer",
    className: "VIP",
    priceKobo: 2500000,
    feeKobo: 48224,
    amountKobo: 2548224,
    status: "refunded",
    paidAt: "2026-11-02T15:30:00Z",
    refundedAt: "2026-11-04T09:00:00Z",
  },
];

/** Preview actions: nothing is saved. "Paying" sends you straight back as if Paystack had confirmed. */
export function sampleActions(now: string): MixerActions {
  let calls = 0;
  const ok = async () => ({});
  return {
    checkout: async () => ({ url: "/mixers/sample?paid=amor_sample" }),
    joinWaitlist: ok,
    leaveWaitlist: ok,
    ticket: async () => (++calls > 1 ? sampleTicket(now, false, false) : null),
    setShowToVip: ok,
    guests: async () => SAMPLE_GUESTS,
    askToSit: ok,
    requests: async () => SAMPLE_REQUESTS,
    answerSit: ok,
    changeRefund: ok,
    // "amor_late": a payment that arrived after the place had gone (refunded).
    payment: async (ref) => (ref === "amor_late" ? "refund_pending" : "paid"),
  };
}
