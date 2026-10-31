/* Darul Uloom – service worker.
   Makes the website, #admin and #teacher installable and gives a fast, offline-tolerant app shell.
   API calls (/api/) and non-GET requests are NEVER cached, so portal data is always live. */
const VERSION = "du-v3";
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

/* Alerts on the phone's notification shade (Web Push). The server sends {title, body, tag, module, portal}. */
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = { title: "Darul Uloom", body: e.data ? e.data.text() : "" };
  }
  const icon = "/icons/" + (d.portal === "admin" ? "admin" : "teacher") + "-192.png";
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(d.title || "Darul Uloom", {
        body: d.body || "",
        tag: d.tag || "drlm",
        icon,
        badge: icon,
        renotify: true,
        data: { portal: d.portal, module: d.module },
      }),
      // an open portal page refreshes its lists at once (no manual refresh needed)
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((list) => list.forEach((c) => c.postMessage({ type: "drlm-refresh", module: d.module }))),
    ])
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const hit = list.find((c) => "focus" in c);
      if (hit) {
        hit.postMessage({ type: "drlm-open", module: d.module });
        return hit.focus();
      }
      const sub = self.location.hostname.split(".")[0];
      const path = sub === "admin" || sub === "teacher" ? "/" : d.portal === "admin" ? "/admin/" : "/teacher/";
      return self.clients.openWindow(path);
    })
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
