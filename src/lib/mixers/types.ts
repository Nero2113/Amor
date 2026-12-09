export type ClassState = "mine" | "offered" | "waiting" | "available" | "full";
export type MixerSummary = {
  id: string;
  name: string;
  venue: string;
  area: string;
  startsAt: string;
  endsAt: string;
  fromKobo: number;
  /** One line for What's on (≤ 120). */
  shortDescription?: string | null;
  /** The full story for the mixer page (≤ 2,000, paragraphs). */
  description?: string | null;
  coverUrl?: string | null;
  photos?: MixerPhoto[];
};
export type MixerPhoto = { id: string; url: string; width: number; height: number };
export type MixerClass = {
  id: string;
  name: string;
  priceKobo: number;
  amountKobo: number;
  perks: string[];
  vipSee: boolean;
  vipSit: boolean;
  state: ClassState;
  offerUntil: string | null;
};
export type MyTicket = {
  id: string;
  mixerId: string;
  mixerName: string;
  venue: string;
  area: string;
  startsAt: string;
  endsAt: string;
  mixerStatus: "live" | "cancelled";
  className: string;
  perks: string[];
  vipSee: boolean;
  vipSit: boolean;
  status: "held" | "paid" | "removed" | "refunded";
  heldUntil: string | null;
  showToVip: boolean;
  qrToken: string | null;
  changeRefundUntil: string | null;
};
export type Guest = {
  id: string;
  firstName: string;
  age: number;
  photoUrl: string | null;
  request: "none" | "pending" | "yes";
};
export type SitRequest = {
  id: string;
  firstName: string;
  age: number;
  photoUrl: string | null;
  status: "pending" | "yes" | "no";
};
export type Purchase = {
  reference: string;
  mixerName: string;
  className: string;
  priceKobo: number;
  feeKobo: number;
  amountKobo: number;
  status: "paid" | "mismatch" | "refund_pending" | "refund_sent" | "refunded" | "refund_failed";
  paidAt: string | null;
  refundedAt: string | null;
};
export type Result = { error?: string };
/** What the mixer screens do (previews pass stand-ins; nothing is saved). */
export type MixerActions = {
  checkout: (classId: string) => Promise<{ url?: string; full?: true; error?: string }>;
  joinWaitlist: (classId: string) => Promise<Result>;
  leaveWaitlist: (classId: string) => Promise<Result>;
  ticket: (mixerId: string) => Promise<MyTicket | null>;
  setShowToVip: (ticketId: string, on: boolean) => Promise<Result>;
  guests: (mixerId: string) => Promise<Guest[]>;
  askToSit: (mixerId: string, userId: string) => Promise<Result>;
  requests: (mixerId: string) => Promise<SitRequest[]>;
  answerSit: (requestId: string, yes: boolean) => Promise<Result>;
  changeRefund: (ticketId: string) => Promise<Result>;
  /** A payment's status by reference (to explain a late payment's refund on the return page). */
  payment: (reference: string) => Promise<Purchase["status"] | "initiated" | null>;
};

/** ₦ with kobo only when there are some: ₦10,000 · ₦253.81. */
export function naira(kobo: number): string {
  const n = kobo / 100;
  return `₦${n.toLocaleString("en-NG", {
    minimumFractionDigits: kobo % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export type AdminMixer = {
  id: string;
  name: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  status: "live" | "cancelled";
  sold: number;
  places: number;
};
export type ClassFields = {
  id?: string;
  name: string;
  priceKobo: number;
  places: number | null;
  placesMen: number | null;
  placesWomen: number | null;
  perks: string[];
  vipSee: boolean;
  vipSit: boolean;
  /** Tickets sold in this class (its price is locked once there are any). */
  sold?: number;
};
export type MixerFields = {
  name: string;
  venue: string;
  areaId: number;
  startsAt: string;
  endsAt: string;
  description: string;
  shortDescription: string;
  classes: ClassFields[];
  /** Pictures already saved (managed separately from Save). */
  photos?: MixerPhoto[];
};
export type DoorRow = {
  ticketId: string;
  firstName: string;
  className: string;
  scannedAt: string | null;
  seatWith: string | null;
};
export type ScanResult = {
  result: "ok" | "used" | "wrong" | "other_mixer" | "refused";
  firstName?: string;
  className?: string;
  mixerName?: string;
};
export type AttentionPayment = {
  reference: string;
  mixerName: string;
  className: string;
  amountKobo: number;
  status: "mismatch" | "refund_failed" | "refund_pending" | "refund_sent";
  firstName: string | null;
};
export type MixerAdminActions = {
  list: () => Promise<AdminMixer[]>;
  load: (id: string) => Promise<MixerFields | null>;
  save: (id: string | null, f: MixerFields) => Promise<{ id?: string; error?: string }>;
  cancel: (id: string, reason: string) => Promise<Result>;
  door: (id: string) => Promise<DoorRow[]>;
  scan: (mixerId: string, token: string) => Promise<ScanResult>;
  attention: () => Promise<AttentionPayment[]>;
  addPhoto: (mixerId: string, form: FormData) => Promise<{ photos?: MixerPhoto[]; error?: string }>;
  removePhoto: (
    mixerId: string,
    photoId: string,
  ) => Promise<{ photos?: MixerPhoto[]; error?: string }>;
  orderPhotos: (
    mixerId: string,
    ids: string[],
  ) => Promise<{ photos?: MixerPhoto[]; error?: string }>;
  retryRefund: (reference: string) => Promise<Result>;
  removeTicket: (ticketId: string, reason: string) => Promise<Result>;
};
