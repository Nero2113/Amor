/** What people type for an event code, tidied: upper case, no spaces or dashes, at most 6. The
 *  server decides whether it's right. */
export function normaliseCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}
