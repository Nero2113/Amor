import type { DeckCard } from "@/lib/discover/deck";

export type PlusStatus = {
  active: boolean;
  endsAt: string | null;
  autoRenew: boolean;
  /** "visa •••• 4081" when a card renews automatically. */
  cardLabel: string | null;
  inGrace: boolean;
  graceUntil: string | null;
  /** Asked to renew automatically, but Paystack couldn't save the card. */
  cardRefused: boolean;
};
export type PlusPerks = {
  superLikesLeft: number;
  boostLeft: boolean;
  boostEndsAt: string | null;
  /** Only people you've liked see you (Plus). */
  incognito?: boolean;
};
export type PlusOffer = { priceKobo: number; amountKobo: number };
export type Result = { error?: string };
export type PlusActions = {
  checkout: (auto: boolean) => Promise<{ url?: string; error?: string }>;
  cancel: () => Promise<Result>;
  status: () => Promise<PlusStatus>;
  /** A payment's status by reference (the return page waits for "paid"). */
  payment: (reference: string) => Promise<string | null>;
};
export type LikesYouActions = {
  likeBack: (id: string) => Promise<{ matchId?: string; error?: string }>;
  pass: (id: string) => Promise<Result>;
};
export type BoostActions = { boost: () => Promise<{ endsAt?: string; error?: string }> };
export type Liker = DeckCard;
