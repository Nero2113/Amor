/** A sign-in code as typed: 6 digits (the owner kept 6, 2026-12-22). Spaces are ignored. Null if it
 *  isn't one. */
export function cleanCode(input: string): string | null {
  const code = input.replace(/\s/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
