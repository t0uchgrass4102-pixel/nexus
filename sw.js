/* Nexus service worker — keeps the app shell for offline use. Never caches /api/* or proxy pages. */
const VERSION = "5.32.2";
const CACHE = "nexus-shell-" + VERSION;
const PRECACHE = [
  "./", "./styles.css?v=" + VERSION, "./app.js?v=" + VERSION,
  "./catalog.json", "./arcade.js?v=" + VERSION, "./manifest.webmanifest", "./icons/icon.svg"
];
const SWR_PATHS = ["/catalog.json"];
const CACHE_FIRST_FILES = ["/styles.css", "/app.js", "/arcade.js", "/manifest.webmanifest"];
const CACHE_FIRST_PREFIXES = ["/icons/", "/vendor/"];

function cleanPath(pathname) {
  // The Worker serves the same app under /nx/; treat those as the same files.
  return pathname.indexOf("/nx/") === 0 ? pathname.slice(3) : pathname;
}
function putInCache(req, res) {
  if (!res || !res.ok) return res;
  const copy = res.clone();
  caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
  return res;
}
function scopeUrl() {
  return (self.registration && self.registration.scope) || self.location.href.replace(/sw\.js.*$/i, "");
}
function shellFallback(req) {
  const scope = scopeUrl();
  return caches.match(req, { ignoreSearch: true })
    .then((hit) => hit || caches.match(scope, { ignoreSearch: true }))
    .then((hit) => hit || caches.match(new URL("index.html", scope).href, { ignoreSearch: true }));
}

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
      .then((keys) => Promise.all(keys.filter((k) => (k.indexOf("nexus-shell-") === 0 && k !== CACHE) || k === "nexus-shell-4.0.0").map((k) => caches.delete(k))))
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
  if (url.pathname.indexOf("/api/") === 0 || url.pathname.indexOf("/nx/api/") === 0) return; // API calls always go to the network
  if (url.pathname === "/cloak" || url.pathname.indexOf("/p") === 0) return; // proxy frames stay live
  const path = cleanPath(url.pathname);

  // HTML pages: network-first so a new version is picked up, cached shell when offline.
  if (req.mode === "navigate" || path === "/" || path === "/index.html") {
    event.respondWith(fetch(req).then((res) => putInCache(req, res)).catch(() => shellFallback(req)));
    return;
  }

  // Catalog: stale-while-revalidate — cached copy at once, fresh copy in the background.
  if (SWR_PATHS.indexOf(path) !== -1) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => {
        const network = fetch(req).then((res) => putInCache(req, res)).catch(() => hit);
        return hit || network;
      })
    );
    return;
  }

  // Versioned static files and arcade.js: cache-first.
  if (CACHE_FIRST_FILES.indexOf(path) !== -1 || CACHE_FIRST_PREFIXES.some((prefix) => path.indexOf(prefix) === 0)) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => putInCache(req, res)).catch(() => undefined))
    );
  }
});
