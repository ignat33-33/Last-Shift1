/* Последняя смена — Service Worker (offline / PWA) */
'use strict';

const CACHE = 'last-shift-pwa-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icons/favicon.ico',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/level.js',
  './js/audio.js',
  './js/render.js',
  './js/main.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (path) => {
      try {
        await cache.add(new URL(path, self.registration.scope));
      } catch (_) { /* ignore single missing asset */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const net = await fetch(req);
      if (net && net.ok) {
        cache.put(req, net.clone()).catch(() => {});
        return net;
      }
      const cached = await cache.match(req);
      if (cached) return cached;
      return net;
    } catch (_) {
      const cached = await cache.match(req) || await cache.match(new URL('./index.html', self.registration.scope));
      if (cached) return cached;
      return new Response('Нет соединения и нет сохранённой копии игры.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
