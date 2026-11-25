/* Amor service worker (app.amor.example only).
 * - Precaches the offline page and icons on install.
 * - Page navigations: network first; if the network fails, show the cached offline page.
 * Nothing else is cached yet, so users never see stale profiles or messages. */
const VERSION = "amor-v1";
const PRECACHE = ["/offline", "/icons/192.png", "/icons/512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode !== "navigate") return;
  event.respondWith(fetch(req).catch(() => caches.match("/offline", { cacheName: VERSION })));
});
