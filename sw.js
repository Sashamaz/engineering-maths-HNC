/**
 * sw.js - Offline Service Worker for Engineering Maths Masterclass
 * Bump CACHE_VERSION whenever you update local files or ?v= query tags.
 */
const CACHE_VERSION = 'eng-maths-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const LOCAL_PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './Lighting_Low.png',
  './Lighting_High.png',
  './storage.js?v=8',
  './units.js?v=8',
  './formula.js?v=8',
  './scratchpad.js?v=8',
  './curriculum.js?v=8',
  './app.js?v=9'
];

const CDN_PRECACHE_URLS = [
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js'
];

const TRUSTED_CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
  'www.gstatic.com'
];

const BYPASS_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com'
];

// ============================================================
// INSTALL: Pre-cache local app shell & third-party CDN libraries
// ============================================================
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);

    // 1. Pre-cache local files strictly
    await cache.addAll(LOCAL_PRECACHE_URLS);

    // 2. Pre-cache CDN assets individually (handles opaque/redirect responses safely)
    await Promise.allSettled(
      CDN_PRECACHE_URLS.map(async (url) => {
        try {
          const req = new Request(url, { mode: 'cors' });
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) {
            await cache.put(url, res);
          }
        } catch (_) {
          // Fallback to no-cors for scripts like cdn.tailwindcss.com if needed
          const opaqueRes = await fetch(new Request(url, { mode: 'no-cors' }));
          if (opaqueRes) {
            await cache.put(url, opaqueRes);
          }
        }
      })
    );

    // Activate immediately instead of waiting for all tabs to close
    await self.skipWaiting();
  })());
});

// ============================================================
// ACTIVATE: Delete outdated caches and take control of open pages
// ============================================================
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

// ============================================================
// FETCH: Routing strategies for HTML, versioned JS, CDN fonts, and Firebase
// ============================================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Never intercept Firebase Auth or Firestore live sync requests
  if (BYPASS_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    return;
  }

  // 2. HTML Navigations (index.html): Network-First so new ?v= script tags always load when online
  if (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith((async () => {
      try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(STATIC_CACHE);
          cache.put('./index.html', networkResponse.clone());
        }
        return networkResponse;
      } catch (_) {
        const cachedPage = await caches.match(request, { ignoreSearch: true })
          || await caches.match('./index.html')
          || await caches.match('./');
        return cachedPage || new Response('Offline — please reconnect once to cache the app.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' }
        });
      }
    })());
    return;
  }

  // 3. Same-Origin Assets (storage.js?v=8, app.js?v=9, manifest.json): Exact-URL Cache-First
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const exactMatch = await caches.match(request);
      if (exactMatch) return exactMatch;

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch (_) {
        // Offline fallback if a different ?v= query version was cached
        const fallbackMatch = await caches.match(request, { ignoreSearch: true });
        return fallbackMatch || Response.error();
      }
    })());
    return;
  }

  // 4. Trusted CDNs (Tailwind, KaTeX CSS/JS + .woff2 math fonts, Firebase SDKs)
  if (TRUSTED_CDN_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch (_) {
        return Response.error();
      }
    })());
    return;
  }
});
