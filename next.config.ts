import type { NextConfig } from "next";
import { missingEnv } from "./src/lib/env";

// Stop a production build that's missing required settings, instead of shipping
// links and redirects that point at localhost. (`next dev` uses local defaults.)
if (process.env.NODE_ENV === "production") {
  const missing = missingEnv(process.env);
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. See .env.example.`,
    );
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  // `next dev` prints every server action's arguments, which would put bank account numbers in the log.
  logging: { serverFunctions: false },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Photo uploads go through a server action. Phones shrink photos before sending
    // (about 1–2 MB); some (e.g. HEIC the browser can't read) arrive as they are, so this
    // matches the server's 15 MB photo limit (src/lib/photos/process.ts).
    serverActions: { bodySizeLimit: "16mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
