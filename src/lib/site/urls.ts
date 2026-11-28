import { getEnv } from "@/lib/env";

/** Absolute URL of the app (where sign-up lives). "Join Amor free" always points here. */
export const appUrl = (path = "/") =>
  `${getEnv("NEXT_PUBLIC_APP_URL", { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL })}${path}`;

/** Absolute URL of the website. */
export const siteUrl = (path = "/") =>
  `${getEnv("NEXT_PUBLIC_SITE_URL", { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL })}${path}`;
