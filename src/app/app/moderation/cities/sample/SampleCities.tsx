"use client";

import { Cities } from "@/components/moderation/Cities";
import type { AdminCity } from "@/lib/cities/types";

const CITIES: AdminCity[] = [
  {
    cityId: "lagos",
    cityName: "Lagos",
    open: true,
    openedAt: "2026-12-01T09:00:00Z",
    women: 0,
    men: 0,
    womenVerified: 0,
    menVerified: 0,
    typedNoArea: 0,
  },
  {
    cityId: "abuja",
    cityName: "Abuja",
    open: false,
    openedAt: null,
    women: 412,
    men: 389,
    womenVerified: 301,
    menVerified: 266,
    typedNoArea: 37,
  },
  {
    cityId: "port-harcourt",
    cityName: "Port Harcourt",
    open: false,
    openedAt: null,
    women: 158,
    men: 171,
    womenVerified: 102,
    menVerified: 117,
    typedNoArea: 12,
  },
];
const TYPED = [
  { cityName: "ibadan", people: 64 },
  { cityName: "enugu", people: 41 },
  { cityName: "benin city", people: 23 },
];

/** Staff Cities page with made-up numbers. Opening a city here only changes the preview. */
export function SampleCities() {
  const db = { cities: CITIES };
  return (
    <Cities
      initial={db.cities}
      typed={TYPED}
      actions={{
        list: async () => ({ cities: db.cities, typed: TYPED }),
        open: async (id) => {
          db.cities = db.cities.map((c) =>
            c.cityId === id ? { ...c, open: true, openedAt: new Date().toISOString() } : c,
          );
          return { ok: true };
        },
      }}
    />
  );
}
