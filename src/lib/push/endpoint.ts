/** The browsers' own push services (Chrome/Android, Firefox, Safari/iOS, Edge/Windows). The
 *  server only ever sends to these, so a member can't make it call some other address. */
const HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

export function isPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}
