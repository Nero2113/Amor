"use client";

import { useMemo } from "react";
import { MixerAdmin } from "@/components/moderation/MixerAdmin";
import type { AdminMixer, MixerAdminActions, MixerFields } from "@/lib/mixers/types";

const AREAS = [
  { id: 1, name: "Ikoyi" },
  { id: 2, name: "Lekki Phase 1" },
  { id: 3, name: "Victoria Island" },
  { id: 4, name: "Yaba" },
];

/** Design preview: mixers are created, edited and cancelled on screen only. */
export function SampleMixerAdmin({ now }: { now: string }) {
  const actions = useMemo<MixerAdminActions>(() => {
    const hour = Math.floor(Date.parse(now) / 3600000) * 3600000;
    const dec: MixerFields = {
      name: "December Mixer",
      venue: "The Garden Room",
      areaId: 1,
      startsAt: new Date(hour + 11 * 86400000).toISOString(),
      endsAt: new Date(hour + 11 * 86400000 + 5 * 3600000).toISOString(),
      description: "Join us on the roof.\n\nDress code: smart casual.",
      shortDescription: "Rooftop drinks, small chops and good music",
      photos: [
        { id: "p1", url: "/samples/lagoon-wide.jpg", width: 1600, height: 900 },
        { id: "p2", url: "/samples/palm-tall.jpg", width: 800, height: 1400 },
      ],
      classes: [
        {
          id: "c1",
          name: "Standard",
          priceKobo: 1000000,
          places: 100,
          placesMen: null,
          placesWomen: null,
          perks: ["Entry and name tag"],
          vipSee: false,
          vipSit: false,
          sold: 42,
        },
        {
          id: "c2",
          name: "VIP",
          priceKobo: 2500000,
          places: null,
          placesMen: 10,
          placesWomen: 10,
          perks: ["Reserved seating", "After-party"],
          vipSee: true,
          vipSit: true,
          sold: 9,
        },
      ],
    };
    const db: { list: AdminMixer[]; fields: Record<string, MixerFields> } = {
      list: [
        {
          id: "m1",
          name: dec.name,
          venue: dec.venue,
          startsAt: dec.startsAt,
          endsAt: dec.endsAt,
          status: "live",
          sold: 51,
          places: 120,
        },
      ],
      fields: { m1: dec },
    };
    return {
      list: async () => db.list,
      load: async (id) => db.fields[id] ?? null,
      save: async (id, f) => {
        const key = id ?? `m${db.list.length + 1}`;
        db.fields[key] = f;
        const places = f.classes.reduce(
          (n, c) => n + (c.places ?? (c.placesMen ?? 0) + (c.placesWomen ?? 0)),
          0,
        );
        const row: AdminMixer = {
          id: key,
          name: f.name,
          venue: f.venue,
          startsAt: f.startsAt,
          endsAt: f.endsAt,
          status: "live",
          sold: 0,
          places,
        };
        db.list = id
          ? db.list.map((m) => (m.id === id ? { ...m, ...row, sold: m.sold } : m))
          : [row, ...db.list];
        return { id: key };
      },
      cancel: async (id) => {
        db.list = db.list.map((m) => (m.id === id ? { ...m, status: "cancelled" } : m));
        return {};
      },
      door: async () => [],
      scan: async () => ({ result: "wrong" }),
      removeTicket: async () => ({}),
      attention: async () => [
        {
          reference: "amor_6d2b9e1f4a7c8b3e0d5f2a9c1e7b4d8f",
          mixerName: "November Mixer",
          className: "VIP",
          amountKobo: 2548224,
          status: "refund_failed",
          firstName: "Kemi",
        },
      ],
      retryRefund: async () => ({}),
      // Like a file too big for the server: the request itself fails.
      addPhoto: async () => {
        throw new Error("Body exceeded the size limit");
      },
      removePhoto: async (id, photoId) => {
        const f = db.fields[id];
        if (f) f.photos = (f.photos ?? []).filter((p) => p.id !== photoId);
        return { photos: f?.photos ?? [] };
      },
      orderPhotos: async (id, ids) => {
        const f = db.fields[id];
        if (f) f.photos = ids.map((x) => f.photos!.find((p) => p.id === x)!);
        return { photos: f?.photos ?? [] };
      },
    };
  }, [now]);
  return (
    <MixerAdmin areas={AREAS} actions={actions} doorHref={() => "/moderation/mixers/door-sample"} />
  );
}
