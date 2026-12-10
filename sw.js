// sw.js — funciona sin conexión. Estrategia: red primero y, si falla, caché.
const CACHE = 'gymlog-v1';

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/tokens.css',
  'css/base.css',
  'css/chart.css',
  'css/flow.css',
  'css/settings.css',
  'js/app.js',
  'js/nav.js',
  'js/ui.js',
  'js/icons.js',
  'js/util.js',
  'js/haptics.js',
  'js/store.js',
  'js/logic.js',
  'js/chart.js',
  'js/backup.js',
  'js/screens/home.js',
  'js/screens/exercise.js',
  'js/screens/finish.js',
  'js/screens/settings.js',
  'js/screens/routine-editor.js',
  'js/screens/exercise-sheet.js',
  'js/screens/record.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

async function precache() {
  const cache = await caches.open(CACHE);
  try {
    await cache.addAll(FILES);
  } catch {
    for (const file of FILES) {
      try {
        await cache.add(file);
      } catch {
        /* se cacheará al pedirse */
      }
    }
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(cleanOldCaches());
});

async function cleanOldCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
  await self.clients.claim();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const sameOrigin = new URL(request.url).origin === self.location.origin;
  if (request.method !== 'GET' || !sameOrigin) return;
  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const index = await cache.match('index.html');
      if (index) return index;
    }
    return Response.error();
  }
}
