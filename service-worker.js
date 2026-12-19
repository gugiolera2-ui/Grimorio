// Service worker del Grimorio: precarica app e database incantesimi,
// poi serve dalla cache aggiornando in background (funziona offline).
// Per pubblicare una nuova versione basta aumentare APP_VERSION.

const APP_VERSION = '5.0.0-redirect';
const CACHE_NAME = `grimorio-v${APP_VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/core/rules.js',
  './js/core/state.js',
  './js/core/data.js',
  './manifest.json',
  ...Array.from({ length: 10 }, (_, level) => `./data/spells/v5_lvl${level}.js`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Un asset mancante non deve bloccare l'installazione degli altri.
      .then((cache) => Promise.allSettled(ASSETS.map((asset) => cache.add(asset))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached
          ?? (request.mode === 'navigate'
            ? caches.match('./index.html')
            : new Response('Non disponibile offline', { status: 503 })));
      return cached ?? network;
    }),
  );
});
