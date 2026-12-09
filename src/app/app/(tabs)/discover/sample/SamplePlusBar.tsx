"use client";

import { PlusBar } from "@/components/plus/PlusBar";

/** Preview: Boost "starts" on screen for 30 minutes; nothing is saved. */
export function SamplePlusBar() {
  return (
    <PlusBar
      perks={{ superLikesLeft: 5, boostLeft: true, boostEndsAt: null }}
      actions={{ boost: async () => ({ endsAt: new Date(Date.now() + 30 * 60000).toISOString() }) }}
    />
  );
}
