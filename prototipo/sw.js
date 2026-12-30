// Keeps the game on the device: it opens at once the next time, spends no data and works without a connection.
// Models and pictures are asked for with the mark of their content (?v=), so a kept one is always right and never asked for again.
// Everything else is asked for first, so a new version shows up right away; the kept copy is only for when there is no connection.
const KEPT = 'noha-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((names) => Promise.all(names.filter((n) => n.startsWith('noha-') && n !== KEPT).map((n) => caches.delete(n)))).then(() => self.clients.claim())));

/** Stores a good answer, and lets go of older versions of the same file. A full device only means it is not kept. */
async function keep(request, answer) {
  if (!answer.ok || answer.status === 206) return;
  try {
    const cache = await caches.open(KEPT), { pathname } = new URL(request.url);
    await cache.put(request, answer);
    for (const old of await cache.keys()) { const url = new URL(old.url); if (url.pathname === pathname && old.url !== request.url) await cache.delete(old); }
  } catch { /* no room */ }
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/tests/')) return;
  const marked = url.searchParams.has('v');
  e.respondWith((async () => {
    const kept = () => caches.match(request, { ignoreSearch: !marked, cacheName: KEPT });
    if (marked) { const found = await kept(); if (found) return found; }
    // The browser may reuse code for some minutes, which would mix two versions: 'no-cache' makes it check with the server
    try { const answer = await (marked ? fetch(request) : fetch(request.url, { cache: 'no-cache', redirect: request.mode === 'navigate' ? 'manual' : 'follow' }));e.waitUntil(keep(request, answer.clone())); return answer; }
    catch (error) { const found = await kept(); if (found) return found; throw error; }
  })());
});
