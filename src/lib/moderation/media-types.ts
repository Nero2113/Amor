export type QueueItem = {
  id: string;
  eventName: string;
  organisation: string;
  kind: "poster" | "trailer";
  url: string | null;
  startsAt: string;
};
export type MediaQueueActions = {
  decide: (
    id: string,
    approve: boolean,
    reason: string,
  ) => Promise<{ ok?: true; gone?: true; error?: string }>;
};
