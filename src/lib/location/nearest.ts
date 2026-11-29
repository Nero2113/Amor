/**
 * The neighbourhood whose centre is closest to a point. Used on the phone only, for "Use my
 * location": the coordinates never leave the device.
 */
export function nearestArea(
  pos: { lat: number; lng: number },
  areas: { id: number; lat: number; lng: number }[],
): number | null {
  const rad = (d: number) => (d * Math.PI) / 180;
  const distance = (a: { lat: number; lng: number }) => {
    const dLat = rad(a.lat - pos.lat);
    const dLng = rad(a.lng - pos.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(pos.lat)) * Math.cos(rad(a.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * Math.asin(Math.sqrt(h));
  };
  let best: number | null = null;
  let bestDistance = Infinity;
  for (const a of areas) {
    const d = distance(a);
    if (d < bestDistance) [best, bestDistance] = [a.id, d];
  }
  return best;
}
