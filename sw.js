// Arrivo phone app: keeps the app's own files for offline opening. Data always comes from the Arrivo cloud.
const CACHE = 'arrivo-m-v4';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const old = (await caches.keys()).filter((x) => x !== CACHE);
  await Promise.all(old.map((x) => caches.delete(x)));
  await self.clients.claim();
  // 0.54.2: phones that still run a version before this one cannot update by themselves: load the new one for them, once
  if (old.includes('arrivo-m-v3')) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});   // not awaited: the page waits for this worker to be active
})()); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // never cache the cloud's answers
  const page = e.request.mode === 'navigate';                               // the page itself: always the newest, never the browser's 10-minute copy
  if (u.searchParams.has('t')) return;                                     // 0.54.2: the version check
  e.respondWith((page ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
// 0.90.0 — a client wrote: Arrivo Cloud wakes this phone, also with the app closed. Always shows something (iPhone stops silent alerts).
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* shown without words */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Arrivo', { body: d.body || '', tag: d.tag || undefined, icon: './icon-192.png', badge: './icon-192.png', data: { thread: d.thread || '' } }));
});
// 0.35.0 — a tap on an Arrivo notice opens the app; 0.90.0: on that conversation
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const thread = (e.notification.data && e.notification.data.thread) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { if (thread) c.postMessage({ openThread: thread }); return c.focus(); }
    return self.clients.openWindow(thread ? './#t=' + encodeURIComponent(thread) : './');
  }));
});
