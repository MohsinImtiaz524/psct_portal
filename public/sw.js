// The service worker enables browser installation. It deliberately does not
// cache pages or API responses, which can contain private student data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
