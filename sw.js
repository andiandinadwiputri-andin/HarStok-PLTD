/* Service worker HarStock: HANYA aset statis (stale-while-revalidate). Permintaan ke GAS / lintas-origin tidak pernah disentuh. */
const VER = 'harstock-v1.0.0';
const ASSETS = ['./', './index.html', './manifest.json', './css/style.css', './js/config.js', './js/core.js', './js/charts.js', './js/export.js', './js/pages-dash.js', './js/pages-order.js', './js/pages-admin.js', './js/app.js', './assets/pln-services.png', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VER).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;           // GAS & CDN: langsung ke jaringan
  e.respondWith(caches.open(VER).then((c) => c.match(r, { ignoreSearch: true }).then((hit) => {
    const net = fetch(r).then((res) => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;                                                             // cache dulu, segarkan di latar
  })));
});
