import app from "@/content/app.json";
import { lagosLabel } from "./times";

const time = (iso: string) => lagosLabel(iso).split(", ")[1]!;

/** Tell a friend: who (first name only), where and when, and when to check on you (end + 30 min). */
export function shareText(p: {
  otherFirstName: string;
  spotName: string;
  address: string | null;
  area: string;
  startsAt: string;
  endsAt: string;
}): string {
  const check = new Date(new Date(p.endsAt).getTime() + 30 * 60 * 1000).toISOString();
  return app.dates.share
    .replace("{name}", p.otherFirstName)
    .replace("{spot}", p.spotName)
    .replace("{place}", p.address ? `${p.address}, ${p.area}` : p.area)
    .replace("{start}", lagosLabel(p.startsAt))
    .replace("{end}", time(p.endsAt))
    .replace("{check}", time(check));
}

/** WhatsApp with the text filled in; the member picks the friend and presses send themselves. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Directions to the spot's own position (never anyone's location). */
export function directionsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: `${lat},${lng}` })}`;
}
