"use client";

import { SAMPLE_AREAS } from "@/components/onboarding/sample-areas";
import { MoveCity } from "@/components/settings/MoveCity";

/** Move city with stand-in actions: sending shows the "waiting for us" state; nothing is saved. */
export function SampleMoveCity() {
  return (
    <MoveCity
      city={{ id: "lagos", name: "Lagos" }}
      area="Yaba"
      areas={SAMPLE_AREAS}
      initial={null}
      index={1}
      actions={{
        request: async (city, area) => {
          const a = SAMPLE_AREAS.find((x) => x.id === area);
          return {
            move: {
              id: "00000000-0000-0000-0000-00000000bb01",
              toCity: city,
              toCityName: city === "abuja" ? "Abuja" : "Port Harcourt",
              toAreaName: a?.name ?? "",
              status: "pending",
              reason: null,
            },
          };
        },
        cancel: async () => ({ ok: true }),
      }}
    />
  );
}
