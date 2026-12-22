// Offline support. The engine and the Firebase SDK (fixed version, for the account) never change, so they come from the cache first; everything else from the network first, with the cache as fallback.
const CACHE = 'rochade-4', CORE = ['./', 'index.html', 'app.js', 'review.js', 'explain.js', 'plan.js', 'lessons.js', 'chess.js', 'konto.js', 'online.js', 'pm-setup.js', 'pm-kit.js', 'pm-cloud.js', 'pm-friends.js', 'fonts/figtree-latin-wght-normal.woff2', 'fonts/young-serif-latin-400-normal.woff2', 'fonts/jetbrains-mono-latin-wght-normal.woff2', 'engine.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rochade-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin, sdk = u.href.startsWith('https://www.gstatic.com/firebasejs/');
  if (e.request.method !== 'GET' || !own && !sdk) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(e.request, { ignoreSearch: own });
    if (old && (sdk || u.pathname.includes('/engine'))) return old;
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r });
    if (!old) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 3000))]);
  })());
});
