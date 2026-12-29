/** A message's time in Lagos, 24-hour with a two-digit hour (00:42, 13:05), like WhatsApp. */
export function chatClock(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  });
}
