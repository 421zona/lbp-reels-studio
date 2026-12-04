const CACHE_NAME = 'lbp-reels-studio-v2-shell-3';
const FONT_CACHE = 'lbp-reels-studio-fonts-3';

function scopedUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

const APP_SHELL_REL_URLS = [
  './',
  './manifest.json',
  './icon.svg',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_REL_URLS.map(scopedUrl)))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== FONT_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept Vite dev source modules or query-versioned dev requests
  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.search.includes('v=') ||
    url.search.includes('t=')
  ) {
    return;
  }

  // Google Fonts: Cache-First strategy
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((response) => {
              if (response && (response.status === 200 || response.type === 'opaque')) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Only cache same-origin app shell & built production assets
  if (url.origin !== self.location.origin) {
    return;
  }

  const scopeRoot = scopedUrl('./');

  // Navigation requests: Network-First with cached app-shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(scopeRoot, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(scopeRoot).then((home) => home || caches.match(request) || Response.error())
        )
    );
    return;
  }

  // Only cache built static assets (assets/, icons, manifest)
  const isCacheableStatic =
    url.pathname.includes('/assets/') ||
    /\.(?:png|svg|ico|webp|woff2?|css|js|json)$/.test(url.pathname);
  if (!isCacheableStatic) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })
  );
});
