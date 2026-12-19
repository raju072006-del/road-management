/* Service worker — ऐप का ढाँचा फ़ोन में cache, ताकि बिना internet भी खुले।
   डेटा (IndexedDB) engine संभालता है; /api और बाहरी फ़ाइलें यहाँ cache नहीं होतीं। */
var VER = '1.0.0-mxu5tidm';
var CACHE = 'rms-app-' + VER;
var SHELL = ['./', 'index.html', 'app.css?v=' + VER, 'config.js?v=' + VER, 'app.js?v=' + VER,
  'engine/engine.js?v=' + VER, 'engine/platform.js', 'engine/code.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css'];
/* नक्शे की tiles: एक बार देखा इलाका बिना internet भी दिखे (अधिकतम ~3000 tiles) */
var TILES = 'rms-tiles', TILE_HOST = /(^|\.)(tile\.openstreetmap\.org|basemaps\.cartocdn\.com|server\.arcgisonline\.com)$/;
function tileFetch(req) {
  return caches.open(TILES).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r.ok) { c.put(req, r.clone()); if (Math.random() < 0.02) c.keys().then(function (k) { if (k.length > 3000) k.slice(0, 600).forEach(function (x) { c.delete(x); }); }); }
        return r;
      });
      return hit || net;
    });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('rms-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (TILE_HOST.test(url.hostname)) { e.respondWith(tileFetch(req)); return; }
  if (url.origin !== location.origin || url.pathname.indexOf('/api/') === 0) return;
  // पेज: पहले network (नया version), न मिले तो cache
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) {
      var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', cp); }); return r;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (r) {
      if (r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
      return r;
    });
  }));
});
