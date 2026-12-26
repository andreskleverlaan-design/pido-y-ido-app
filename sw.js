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
// Avisos push (026-gemakken.sql + Edge Function avisos-push): pedido nuevo aunque la app esté cerrada.
// suave = aviso a un seguidor (056-seguir.sql): sin quedarse fijo en pantalla y con una sola vibración.
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Pido y Ido', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '¡Pedido nuevo!', {
    body: d.body || 'Abre Pido y Ido para aceptarlo.', icon: d.icon || '/icons/icon-192.png', badge: '/icons/icon-192.png',
    tag: d.tag || 'pyi-pedido', renotify: !d.suave, requireInteraction: !d.suave, vibrate: d.suave ? [120] : [300, 120, 300, 120, 300], data: { url: d.url || '/#/rest' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/#/rest';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) { try { cs[i].navigate(url); } catch (x) {} return cs[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
