/** "amor-my-data-2026-12-11.json", dated in Lagos time. */
export function exportFilename(now: Date): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
  return `amor-my-data-${day}.json`;
}

/** Organisers' events and the check state of each poster or trailer (storage paths left out). */
export function withOrganiserData(
  data: Record<string, unknown>,
  events: unknown[] | null,
  media: Record<string, unknown>[] | null,
): Record<string, unknown> {
  if (!events && !media) return data;
  return {
    ...data,
    organised_events: events ?? [],
    event_media: (media ?? []).map(({ storage_path: _path, ...rest }) => rest),
  };
}
