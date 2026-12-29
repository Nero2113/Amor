import { getEnv } from "@/lib/env";

/** Absolute URL of the app (where sign-up lives). "Join Amor free" always points here. */
export const appUrl = (path = "/") =>
  `${getEnv("NEXT_PUBLIC_APP_URL", { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL })}${path}`;

/** The link an event selling on Amor gets when the organiser gives none (events need an https one). */
export const eventsLink = () => appUrl("/events").replace(/^http:/, "https:");

/** Absolute URL of the website. */
export const siteUrl = (path = "/") =>
  `${getEnv("NEXT_PUBLIC_SITE_URL", { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL })}${path}`;
