import type { Liker, LikesYouActions, PlusActions, PlusStatus } from "@/lib/plus/types";

/** Made-up data for previews and the prototype (scenery photos only; nothing is saved). */
export const SAMPLE_LIKERS: Liker[] = [
  ["Bisi", 26, "Yaba · your area", "palm-tall", "Party jollof is the only jollof 😄"],
  ["Kemi", 28, "Surulere · ~20 min away", "lagoon-wide", null],
  ["Femi", 30, "Ikeja · ~35 min away", "palm-tall", null],
].map(([name, age, place, photo, note], i) => ({
  id: `00000000-0000-4000-8000-0000000000b${i + 1}`,
  name: name as string,
  age: age as number,
  place: place as string,
  verified: i === 0,
  note: note as string | null,
  photo: {
    url: `/samples/${photo}.jpg`,
    width: photo === "palm-tall" ? 800 : 1600,
    height: photo === "palm-tall" ? 1400 : 900,
    crop: { x: 0.5, y: 0.45, zoom: 1 },
  },
  prompt: null,
}));

export const sampleLikesActions: LikesYouActions = {
  // Bisi had already liked you: liking back is a match.
  likeBack: async (id) => (id === SAMPLE_LIKERS[0]!.id ? { matchId: "sample-match" } : {}),
  pass: async () => ({}),
};

export function samplePlus(now: string, as: "free" | "plus" | "card-no"): PlusStatus {
  const ends = new Date(Date.parse(now) + 21 * 86400000).toISOString();
  if (as === "free")
    return {
      active: false,
      endsAt: null,
      autoRenew: false,
      cardLabel: null,
      inGrace: false,
      graceUntil: null,
      cardRefused: false,
    };
  return {
    active: true,
    endsAt: ends,
    autoRenew: as === "plus",
    cardLabel: as === "plus" ? "visa •••• 4081" : null,
    inGrace: false,
    graceUntil: null,
    cardRefused: as === "card-no",
  };
}

/** Preview: "paying" comes straight back as if Paystack had confirmed; cancelling turns auto-renew off. */
export function samplePlusActions(now: string, as: "free" | "plus" | "card-no"): PlusActions {
  const db = { status: samplePlus(now, as) };
  return {
    checkout: async () => ({ url: "/plus/sample?paid=amor_sample" }),
    cancel: async () => {
      db.status = { ...db.status, autoRenew: false, cardLabel: null };
      return {};
    },
    status: async () =>
      db.status.active
        ? db.status
        : { ...samplePlus(now, "plus"), autoRenew: false, cardLabel: null },
    payment: async () => "paid",
  };
}
