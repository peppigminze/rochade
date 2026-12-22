// Offline support. The engine never changes, so it comes from the cache first; everything else from the network first, with the cache as fallback.
const CACHE = 'rochade-1', CORE = ['./', 'index.html', 'app.js', 'review.js', 'explain.js', 'plan.js', 'lessons.js', 'chess.js', 'engine.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rochade-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin, font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !own && !font) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(e.request, { ignoreSearch: own });
    if (old && (font || u.pathname.includes('/engine'))) return old;
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r });
    if (!old) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 3000))]);
  })());
});
