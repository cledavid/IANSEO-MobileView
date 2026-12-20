'use strict';

// Service worker: keeps a copy of the interface so that it opens even if the
// server does not answer. The data (API, PHP files) is never cached.
const CACHE = 'mobileview';
const SHELL = ['index.html', 'style.css', 'i18n.js', 'app.js', 'shared.js', 'plan.js', 'scores.js', 'finals.js', 'settings.js',
  'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const URLS = SHELL.map(file => new URL(file, self.location).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// Network first: an update of the module is picked up right away.
self.addEventListener('fetch', event => {
  let url = event.request.url.split('?')[0];
  if (url === new URL('./', self.location).href) url += 'index.html';
  if (event.request.method !== 'GET' || !URLS.includes(url)) return;
  event.respondWith(fetch(event.request)
    .then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(url, copy)));
      }
      return response;
    })
    .catch(async () => (await caches.match(url)) || Response.error()));
});
