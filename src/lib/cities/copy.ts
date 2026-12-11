import app from "@/content/app.json";

/** Fills "{city}" in copy with the member's city (Lagos members see exactly the words they always did). */
export function cityText(template: string, city: string): string {
  return template.replaceAll("{city}", city);
}

/** "Get help now" numbers: 112 for everyone, plus the state line where we've confirmed one (Lagos for now;
 *  FCT and Rivers numbers are added once the owner confirms them). */
export function emergencyNumbers(cityId: string): [string, string][] {
  const H = app.dates.homeSafe;
  return [
    ...(H.numbers as [string, string][]),
    ...(cityId === "lagos" ? (H.lagosNumbers as [string, string][]) : []),
  ];
}
