export type AdminSpot = {
  id: string;
  name: string;
  kind: string;
  address: string | null;
  area: string;
  areaId: number;
  lat: number;
  lng: number;
  active: boolean;
  source: "overture" | "admin";
  openFlags: number;
};
export type SpotFields = {
  name: string;
  kind: string;
  address: string;
  areaId: number;
  lat: number;
  lng: number;
};
export type SpotFlag = {
  id: string;
  spotId: string;
  spotName: string;
  note: string | null;
  createdAt: string;
};
export type VenueFilter = { query?: string; kind?: string; active?: boolean };

/** What the venue screen saves through (the design preview passes stand-ins). */
export type VenueActions = {
  list: (f: VenueFilter, offset?: number) => Promise<AdminSpot[]>;
  save: (id: string | null, fields: SpotFields) => Promise<{ id?: string; error?: string }>;
  setActive: (
    id: string,
    active: boolean,
    reason: string,
  ) => Promise<{ ok?: true; error?: string }>;
  flags: () => Promise<SpotFlag[]>;
  resolve: (id: string) => Promise<{ ok?: true }>;
};
