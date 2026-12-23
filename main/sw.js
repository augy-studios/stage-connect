// Bump CACHE on every deploy that changes anything this worker serves. A
// changed worker file is what makes the browser install it and show the
// update bar.
const CACHE = "stage-connect-v13";

// The icon libraries (about 4.6 MB) change rarely, so they live in their own
// cache and are fetched again only when ICON_CACHE is bumped. They are what
// lets the reaction picker work offline.
const ICON_CACHE = "stage-connect-icons-v1";

const ASSETS = [
  "/",
  "/index.html",
  "/remote",
  "/credits",
  "/style.css",
  "/css/landing.css",
  "/script.js",
  "/js/landing/home.js",
  "/js/landing/mock.js",
  "/js/landing/art.js",
  "/js/p2p.js",
  "/js/remote-host.js",
  "/js/remote.js",
  "/assets/slug-words.json",
  "/css/theme.css",
  "/css/components.css",
  "/css/liquid-glass.css",
  "/js/glass.js",
  "/js/glass-blobs.js",
  "/js/glass-page.js",
  "/js/icons.js",
  "/js/ui.js",
  "/js/theme.js",
  "/js/sw-update.js",
  "/js/reactions.js",
  "/js/icon-picker.js",
  "/js/tour.js",
  // three.js and the 3D scene are cached on first use, not on install.
  "/assets/i18n/boot.js",
  "/assets/i18n/i18n.js",
  "/assets/i18n/locales.js",
  "/assets/i18n/switcher.js",
  "/assets/i18n/en.json",
  "/assets/i18n/zh-sg.json",
  "/assets/i18n/ms.json",
  "/assets/i18n/ta.json",
  "/SCL-main.png",
  "/favicon.ico",
  "/manifest.json"
];

// Written by tools/sync-shared.mjs from js/icon-sets/.
// ICON_FILES:start
const ICON_FILES = [
  "/js/icon-sets/animals-tags.js",
  "/js/icon-sets/animals.js",
  "/js/icon-sets/iconoven-tags.js",
  "/js/icon-sets/iconoven/abacus.js",
  "/js/icon-sets/iconoven/cake.js",
  "/js/icon-sets/iconoven/cricket.js",
  "/js/icon-sets/iconoven/file-preview.js",
  "/js/icon-sets/iconoven/hypothesis.js",
  "/js/icon-sets/iconoven/microwave.js",
  "/js/icon-sets/iconoven/place-of-worship.js",
  "/js/icon-sets/iconoven/seed.js",
  "/js/icon-sets/iconoven/tax-free.js",
  "/js/icon-sets/iconoven/wind-gust.js",
  "/js/icon-sets/lucide-lab.js",
  "/js/icon-sets/lucide-tags.js",
  "/js/icon-sets/lucide.js",
  "/js/icon-sets/parts.js",
  "/js/icon-sets/tabler-tags.js",
  "/js/icon-sets/tabler.js",
];
// ICON_FILES:end

// No skipWaiting here and no clients.claim in activate: a new worker waits
// until somebody presses Reload in the update bar.
self.addEventListener("install", (event) => {
  event.waitUntil(Promise.all([
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)),
    // Only what is missing: a cache from an earlier worker is reused.
    caches.open(ICON_CACHE).then(async (cache) => {
      const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
      await cache.addAll(ICON_FILES.filter((f) => !have.has(f)));
    }),
  ]));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE && key !== ICON_CACHE).map((key) => caches.delete(key))
      )
    )
  );
});

self.addEventListener("message", (event) => {
  const type = typeof event.data === "string" ? event.data : event.data?.type;

  // The only place either of these is ever called.
  if (type === "skip-waiting") {
    event.waitUntil(self.skipWaiting().then(() => self.clients.claim()));
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Live data, other sites (the API, PeerJS, fonts, ads) and anything that
  // is not a plain read go straight to the network.
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/js/icon-sets/")) {
    event.respondWith(
      caches.open(ICON_CACHE).then((cache) =>
        cache.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        }))
      )
    );
    return;
  }

  // Stale while revalidate, with the app's page for a navigation that was
  // never cached.
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => cached || (request.mode === "navigate" ? caches.match("/") : Response.error()));
      return cached || fetched;
    })
  );
});
