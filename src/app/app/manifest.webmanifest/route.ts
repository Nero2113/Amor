// Web app manifest for app.amor.example only (the proxy rewrites /manifest.webmanifest
// on the app host to this route; the website host never links it).

export function GET() {
  const manifest = {
    name: "Amor",
    short_name: "Amor",
    description: "Nigerian dating where everyone is NIN-verified.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFEDE4",
    theme_color: "#6B1D2F",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "content-type": "application/manifest+json; charset=utf-8" },
  });
}
