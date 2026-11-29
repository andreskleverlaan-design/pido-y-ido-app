/* Pido y Ido: no offline cache (always the newest version). Clears old caches from the earlier app version.
   The fetch handler goes straight to the network; it is there so older Chrome and Samsung Internet offer "Instalar". */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pido y Ido</title>' +
      '<body style="font-family:sans-serif;background:#FAF8F5;color:#1F4D3A;text-align:center;padding:60px 24px"><h2>Sin conexión</h2><p>Revisa tu internet y vuelve a intentar.</p>' +
      '<button onclick="location.reload()" style="background:#FF6B2C;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:16px">Reintentar</button></body>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }));
});
