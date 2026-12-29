"use client";

import { FiltersButton, NO_FILTERS } from "@/components/discover/FiltersButton";

/** Discover's Filters with a stand-in save (nothing is stored). */
export function SampleFilters({ plus }: { plus: boolean }) {
  return <FiltersButton plus={plus} initial={NO_FILTERS} save={async () => ({})} />;
}
