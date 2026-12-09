
const CACHE = 'cz-trainer-20261209-v3';

const INDEX = new URL(
  './index.html', self.registration.scope
).href;

const FILES = [
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await cache.addAll(
      FILES.map(url =>
        new Request(
          new URL(url, self.registration.scope),
          { cache: 'reload' }
        )
      )
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys.filter(key =>
        key !== CACHE &&
        (key.startsWith('cz-lektion1-') ||
         key.startsWith('cz-trainer-'))
      ).map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET' ||
      !request.url.startsWith(
        self.registration.scope
      )) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);

    try {
      const response = await fetch(request, {
        cache: 'no-cache'
      });

      if (response.ok) {
        const url = new URL(request.url);
        const root = new URL(
          self.registration.scope
        );

        const isIndex =
          url.pathname === root.pathname ||
          url.pathname === new URL(INDEX).pathname;

        await cache.put(
          isIndex ? INDEX : request,
          response.clone()
        );
      }

      return response;

    } catch (error) {
      const saved = await cache.match(request);
      if (saved) return saved;

      if (request.mode === 'navigate') {
        const index = await cache.match(INDEX);
        if (index) return index;
      }

      return Response.error();
    }
  })());
});
