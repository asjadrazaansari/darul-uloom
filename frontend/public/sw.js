/* Darul Uloom – service worker.
   Makes the website, #admin and #teacher installable and gives a fast, offline-tolerant app shell.
   API calls (/api/) and non-GET requests are NEVER cached, so portal data is always live. */
const VERSION = "du-v2";
const SHELL = "shell-" + VERSION;
const ASSETS = "assets-" + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/", "/icons/icon-192.png", "/icons/icon-512.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fonts / maps / other origins: browser handles
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/actuator/")) return; // live data only

  // page loads: network first (always the newest build), cached shell when offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || Response.error()))
    );
    return;
  }

  // images / icons / manifests: cached copy first, refreshed in the background
  e.respondWith(
    caches.open(ASSETS).then((cache) =>
      cache.match(req).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    )
  );
});
