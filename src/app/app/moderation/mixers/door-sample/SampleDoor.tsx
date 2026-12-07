"use client";

import { useMemo } from "react";
import { DoorScan } from "@/components/moderation/DoorScan";
import type { DoorRow, MixerAdminActions } from "@/lib/mixers/types";

/** Design preview: scanning and removing work on screen only. Codes "sample-ticket-ayo" and so on. */
export function SampleDoor() {
  const actions = useMemo<Pick<MixerAdminActions, "door" | "scan" | "removeTicket">>(() => {
    const rows: DoorRow[] = [
      { ticketId: "t1", firstName: "Ayo", className: "VIP", scannedAt: null, seatWith: "Bunmi" },
      {
        ticketId: "t2",
        firstName: "Bunmi",
        className: "Standard",
        scannedAt: null,
        seatWith: "Ayo",
      },
      { ticketId: "t3", firstName: "Tolu", className: "Standard", scannedAt: null, seatWith: null },
    ];
    const db = { list: rows };
    return {
      door: async () => db.list,
      scan: async (_mixer, token) => {
        if (token === "sample-ticket-january")
          return { result: "other_mixer", mixerName: "January Mixer" };
        const name = token.replace("sample-ticket-", "");
        const row = db.list.find((r) => r.firstName.toLowerCase() === name);
        if (!row) return { result: "wrong" };
        if (row.scannedAt)
          return { result: "used", firstName: row.firstName, className: row.className };
        db.list = db.list.map((r) =>
          r === row ? { ...r, scannedAt: new Date().toISOString() } : r,
        );
        return { result: "ok", firstName: row.firstName, className: row.className };
      },
      removeTicket: async (id) => {
        db.list = db.list.filter((r) => r.ticketId !== id);
        return {};
      },
    };
  }, []);
  return <DoorScan mixerId="sample" mixerName="December Mixer" actions={actions} />;
}
