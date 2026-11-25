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
  cacheComponents: true,
  partialPrefetching: true,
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
