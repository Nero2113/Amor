/** Absolute URL of the app (where sign-up lives). "Join Amor free" always points here. */
export const appUrl = (path = "/") =>
  `${process.env.NEXT_PUBLIC_APP_URL ?? "http://app.localhost:3000"}${path}`;
