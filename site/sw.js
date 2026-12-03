// Offline support for the installed (home-screen) app.
// App files: network first, cached copy when offline. data.json is large, so it is cached once and refreshed in the background.
const CACHE = 'poecraft-v1';
const SHELL = ['./', './index.html', './weights2.json', './i18n.js', './market.js', './prices.js', './guide.js', './engine.js', './advisor.js', './ev.js', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // prices from GitHub and icons from the CDN go straight to the network
  if (/\/(data|weights2)\.json$/.test(u.pathname)) {
    e.respondWith(caches.open(CACHE).then(async c => { const hit = await c.match(e.request); const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit); return hit || net; }));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
});
