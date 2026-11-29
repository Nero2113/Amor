"use client";

import { useState } from "react";
import { MatchMoment } from "@/components/discover/MatchMoment";

export function MatchMomentSample() {
  const [open, setOpen] = useState(true);
  return (
    <MatchMoment
      match={
        open
          ? {
              matchId: "00000000-0000-4000-8000-0000000000a9",
              person: {
                id: "00000000-0000-4000-8000-0000000000c1",
                name: "Chioma",
                photo: {
                  url: "/samples/palm-tall.jpg",
                  width: 800,
                  height: 1400,
                  crop: { x: 0.5, y: 0.4, zoom: 1 },
                },
              },
            }
          : null
      }
      me={{
        url: "/samples/lagoon-wide.jpg",
        width: 1600,
        height: 900,
        crop: { x: 0.5, y: 0.5, zoom: 1 },
      }}
      onClose={() => setOpen(false)}
    />
  );
}
