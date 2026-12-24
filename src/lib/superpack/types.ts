export type SuperLikesLeft = { extraLeft: number; weekEndsAt: string | null; plus: boolean };
export type SuperPackOffer = { priceKobo: number; feeKobo: number; amountKobo: number };
export type SuperPackActions = {
  checkout: () => Promise<{ url?: string; error?: string }>;
  /** A payment's status by reference ("paid" once Paystack confirms). */
  payment: (reference: string) => Promise<string | null>;
  left: () => Promise<SuperLikesLeft>;
};
