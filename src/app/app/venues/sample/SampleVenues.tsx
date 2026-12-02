"use client";

import { useMemo } from "react";
import { SAMPLE_SPOTS } from "@/components/dates/sample";
import { VenueAdmin } from "@/components/venues/VenueAdmin";
import type { AdminSpot, SpotFlag, VenueActions } from "@/lib/venues/types";

const AREAS = ["Ikoyi", "Lagos Island", "Lekki Phase 1", "Victoria Island", "Yaba"].map(
  (name, i) => ({ id: i + 1, name }),
);

/** Design preview: editing and hiding work on screen; nothing is saved. */
export function SampleVenues() {
  const actions = useMemo<VenueActions>(() => {
    const spots: AdminSpot[] = SAMPLE_SPOTS.map((s, i) => ({
      id: s.id,
      name: s.name,
      kind: s.kind,
      address: s.address,
      area: s.area,
      areaId: AREAS.find((a) => a.name === s.area)?.id ?? 1,
      lat: s.lat,
      lng: s.lng,
      active: true,
      source: i % 3 ? "overture" : "admin",
      openFlags: i === 1 || i === 4 ? 1 : 0,
    }));
    const flags: SpotFlag[] = [
      {
        id: "f1",
        spotId: spots[1]!.id,
        spotName: spots[1]!.name,
        note: "It closed last month.",
        createdAt: "2026-12-01T10:00:00Z",
      },
      {
        id: "f2",
        spotId: spots[4]!.id,
        spotName: spots[4]!.name,
        note: null,
        createdAt: "2026-12-02T09:00:00Z",
      },
    ];
    const db = { spots, flags };
    return {
      list: async (f) =>
        db.spots.filter(
          (s) =>
            (!f.query || s.name.toLowerCase().includes(f.query.trim().toLowerCase())) &&
            (!f.kind || s.kind === f.kind) &&
            (f.active === undefined || s.active === f.active),
        ),
      save: async (id, fields) => {
        const area = AREAS.find((a) => a.id === fields.areaId)?.name ?? "";
        if (id) db.spots = db.spots.map((s) => (s.id === id ? { ...s, ...fields, area } : s));
        else {
          const made = crypto.randomUUID();
          db.spots = [
            ...db.spots,
            { id: made, ...fields, area, active: true, source: "admin", openFlags: 0 },
          ];
          return { id: made };
        }
        return { id };
      },
      setActive: async (id, active) => {
        db.spots = db.spots.map((s) => (s.id === id ? { ...s, active } : s));
        return { ok: true };
      },
      flags: async () => db.flags,
      resolve: async (id) => {
        db.flags = db.flags.filter((f) => f.id !== id);
        return { ok: true };
      },
    };
  }, []);
  return (
    <div className="flex min-h-dvh flex-col bg-app px-4 py-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-6">
        <VenueAdmin actions={actions} areas={AREAS} />
      </div>
    </div>
  );
}
