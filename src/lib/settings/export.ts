/** "amor-my-data-2026-12-11.json", dated in Lagos time. */
export function exportFilename(now: Date): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
  return `amor-my-data-${day}.json`;
}
