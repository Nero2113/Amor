/* Amor service worker (app.amor.example only).
 * - Precaches the self-contained offline page (public/offline.html: inline styles,
 *   no other files), so it always renders correctly with no connection.
 * - Page navigations: network first; if the network fails, show the offline page.
 * Nothing else is cached, so users never see stale profiles or messages.
 * Bump VERSION whenever offline.html changes so installed apps pick up the new copy. */
const VERSION = "amor-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.add(new Request(OFFLINE_URL, { cache: "reload" })))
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
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match("/offline.html", { cacheName: VERSION })),
  );
});

// Web push: show the notification; tapping it opens (or focuses) the right page.
self.addEventListener("push", (event) => {
  let data = { title: "Amor", body: "", url: "/" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    // not JSON: show the default
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/192.png",
      badge: "/icons/192.png",
      data: { url: data.url },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only ever open our own pages.
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => w.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
