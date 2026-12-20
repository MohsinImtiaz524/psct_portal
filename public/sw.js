// Bump SW_VERSION whenever branding, icons, or PWA metadata change so
// installed apps pick up the update in place without reinstalling.
const SW_VERSION = "2";
const DEFAULT_ICON = `/pwa-icon-192.png?v=${SW_VERSION}`;

// The service worker enables browser installation and controlled updates.
// It deliberately does not cache pages or API responses, which can contain
// private student data.
self.addEventListener("install", (event) => {
  // Only activate immediately on very first install (no existing controller).
  // For updates, wait until the user clicks "Update" (SKIP_WAITING message).
  if (!self.registration.active) {
    event.waitUntil(self.skipWaiting());
  }
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if (self.caches) {
        const keys = await self.caches.keys();
        await Promise.all(keys.map((key) => self.caches.delete(key)));
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const title = payload.title || "NSCT Prep Portal";
  const options = {
    body: payload.body || "A little practice today goes a long way.",
    icon: payload.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_ICON,
    tag: payload.tag || "nsct-reminder",
    data: payload.data || { url: "/subjects" },
    vibrate: [120, 60, 120],
    renotify: false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/subjects", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    for (const client of clients) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
