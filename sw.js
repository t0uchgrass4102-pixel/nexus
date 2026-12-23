/* Nexus service worker — keeps the app shell for offline use. Never caches /api/* or proxy pages. */
const VERSION = "2.2.0";
const CACHE = "nexus-shell-" + VERSION;
const PRECACHE = [
  "/", "/index.html", "/styles.css?v=" + VERSION, "/app.js?v=" + VERSION,
  "/catalog.json", "/arcade.js?v=" + VERSION, "/manifest.webmanifest", "/icons/icon.svg"
];
const NETWORK_FIRST_PATHS = ["/", "/index.html", "/app.js", "/styles.css", "/catalog.json", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf("nexus-shell-") === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0) return;         // API calls always go to the network
  if (url.pathname === "/cloak" || url.pathname.indexOf("/p") === 0) return; // proxy frames stay live
  const path = url.pathname;

  if (path.indexOf("/icons/") === 0 || path === "/arcade.js") {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true })))
    );
    return;
  }

  if (NETWORK_FIRST_PATHS.indexOf(path) !== -1) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("/index.html")))
    );
  }
});
