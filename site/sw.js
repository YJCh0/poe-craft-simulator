// Offline support for the installed (home-screen) app.
// App files: network first, cached copy when offline. data.json is large, so it is cached once and refreshed in the background.
const CACHE = 'poecraft-v30';
const SHELL = ['./', './index.html', './i18n.js', './market.js', './icons.js', './icons-poe1.webp', './icons-poe2.webp', './prices-snapshot.js', './prices.js', './guide.js', './engine.js', './itemtext.js', './advisor.js', './ev.js', './app.js', './recipe.js', './pages.js', './changes.js', './style.css', './manifest.webmanifest', './fonts/Fontin-SmallCaps.woff2', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // prices from GitHub and icons from the CDN go straight to the network
  if (/\/(data|weights2)\.json$/.test(u.pathname)) {
    // versioned URL (data.json?v=1.2.1): cached copy is exact for that version; older versions are dropped
    e.respondWith(caches.open(CACHE).then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) { c.put(e.request, r.clone()); for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); } } return r; }));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
});
