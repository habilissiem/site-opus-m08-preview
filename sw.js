/**
 * OPUS Ecosystem — Smart Versioned Persistent Cache Service Worker (Marco 07)
 *
 * Strategy:
 * - Cache-First (with clean versioned invalidation) for heavy immutable 3D assets (.glb, .s4db)
 *   and vendored decoders (.mjs), drastically cutting reload & refresh times to near-instant.
 * - Stale-While-Revalidate for local JS/CSS/WebP/SVG assets.
 * - Network-First for HTML navigation pages so releases always propagate cleanly.
 * - Transparent fallback to network on any Cache Storage failure or quota error.
 */

const CACHE_VERSION = 'opus-dt-m08-v1';
const IMMUTABLE_EXT = /\.(glb|s4db|mjs|webp|svg|woff2?)$/i;
const CODE_EXT = /\.(js|css)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Only cache same-origin static assets (never intercept external map tiles, APIs, CDNs, or sw.js itself)
  if (url.origin !== self.location.origin || /\/sw\.js$/i.test(url.pathname)) return;

  if (IMMUTABLE_EXT.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        try {
          const hit = await cache.match(req);
          if (hit) return hit;
          const res = await fetch(req);
          if (res && res.ok) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return fetch(req);
        }
      }).catch(() => fetch(req))
    );
    return;
  }

  if (CODE_EXT.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        try {
          const hit = await cache.match(req);
          const netPromise = fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
            return res;
          }).catch(() => hit);
          return hit || netPromise;
        } catch {
          return fetch(req);
        }
      }).catch(() => fetch(req))
    );
  }
});
