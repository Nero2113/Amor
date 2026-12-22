/** A sign-in code as typed: 6 digits today, 8 once the live setting is switched (both accepted, so
 *  the switch can happen at any time). Spaces are ignored. Null if it isn't one. */
export function cleanCode(input: string): string | null {
  const code = input.replace(/\s/g, "");
  return /^(\d{6}|\d{8})$/.test(code) ? code : null;
}
